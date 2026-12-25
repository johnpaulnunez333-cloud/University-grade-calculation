import ipaddress
import platform
import resource
import time

from flask import Blueprint, current_app, g, jsonify, request
from pydantic import BaseModel, ConfigDict, Field, field_validator

from . import audit, db
from .guards import admin_required, login_required, parse_body

bp = Blueprint("admin", __name__)
STARTED_AT = time.time()
LOG_CATEGORIES = ("activity", "security", "system")
LOG_SEVERITIES = ("info", "warn", "error", "critical")


def _normalize_ip(value):
    try:
        return str(ipaddress.ip_address(value.strip()))
    except ValueError as exc:
        raise ValueError("IP address is not valid.") from exc


class IpIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ip: str = Field(min_length=2, max_length=45)

    @field_validator("ip")
    @classmethod
    def validate_ip(cls, value):
        return _normalize_ip(value)


class BlockIn(IpIn):
    minutes: int = Field(ge=1, le=10080)
    reason: str = Field(min_length=3, max_length=120)


def _iso(value):
    return value.isoformat() if value is not None else None


def _int_arg(name, default, low, high):
    raw = request.args.get(name, "")
    if raw == "":
        return default
    try:
        value = int(raw)
    except ValueError:
        return default
    return max(low, min(value, high))


def _choice(name, allowed):
    value = request.args.get(name, "")
    return value if value in allowed else ""


def _log_out(row):
    return {
        "id": row["id"],
        "created_at": _iso(row["created_at"]),
        "category": row["category"],
        "severity": row["severity"],
        "status": row["status"],
        "action": row["action"],
        "actor_email": row["actor_email"],
        "ip": row["ip"],
        "method": row["method"],
        "path": row["path"],
        "target": row["target"],
    }


@bp.get("/health")
@login_required
@admin_required
def health():
    started = time.perf_counter()
    db.fetch_one("select 1 as ok")
    latency = round((time.perf_counter() - started) * 1000, 1)

    counts = db.fetch_one(
        """
        select
          (select count(*) from users) as users,
          (select count(*) from subjects) as subjects,
          (select count(*) from sessions where expires_at > now()) as active_sessions,
          (select count(*) from blocked_ips where blocked_until > now()) as blocked_ips,
          (select count(*) from audit_logs
             where severity in ('error', 'critical')
               and created_at > now() - interval '1 hour') as errors_last_hour,
          (select count(*) from audit_logs
             where category = 'security'
               and created_at > now() - interval '1 hour') as threats_last_hour
        """
    )

    settings = current_app.config["SETTINGS"]
    status = "ok"
    if latency > 500 or counts["errors_last_hour"] > 20:
        status = "degraded"

    return jsonify(
        status=status,
        uptime_seconds=int(time.time() - STARTED_AT),
        python_version=platform.python_version(),
        memory_mb=round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024, 1),
        db_latency_ms=latency,
        pool=db.pool_stats(),
        counts={key: int(value) for key, value in counts.items()},
        mail_configured=bool(settings.gmail_address and settings.gmail_app_password),
    )


@bp.get("/logs")
@login_required
@admin_required
def logs():
    category = _choice("category", LOG_CATEGORIES)
    severity = _choice("severity", LOG_SEVERITIES)
    limit = _int_arg("limit", 50, 1, 200)
    offset = _int_arg("offset", 0, 0, 100000)
    rows = db.fetch_all(
        """
        select a.id, a.created_at, a.category, a.severity, a.status, a.action,
               u.email as actor_email, a.ip, a.method, a.path, a.target
        from audit_logs a
        left join users u on u.id = a.actor_id
        where (%s = '' or a.category = %s)
          and (%s = '' or a.severity = %s)
        order by a.created_at desc, a.id desc
        limit %s offset %s
        """,
        (category, category, severity, severity, limit + 1, offset),
    )
    return jsonify(logs=[_log_out(row) for row in rows[:limit]], has_more=len(rows) > limit)


@bp.get("/threats/summary")
@login_required
@admin_required
def threats_summary():
    by_action = db.fetch_all(
        """
        select action, count(*) as count
        from audit_logs
        where category = 'security' and created_at > now() - interval '24 hours'
        group by action
        order by count desc
        limit 20
        """
    )
    top_ips = db.fetch_all(
        """
        select ip, count(*) as count
        from audit_logs
        where category = 'security' and created_at > now() - interval '24 hours'
        group by ip
        order by count desc
        limit 10
        """
    )
    blocked = db.fetch_all(
        """
        select ip, reason, blocked_until, created_at
        from blocked_ips
        where blocked_until > now()
        order by created_at desc
        limit 100
        """
    )
    return jsonify(
        by_action=[{"action": row["action"], "count": row["count"]} for row in by_action],
        top_ips=[{"ip": row["ip"], "count": row["count"]} for row in top_ips],
        blocked=[
            {
                "ip": row["ip"],
                "reason": row["reason"],
                "blocked_until": _iso(row["blocked_until"]),
                "created_at": _iso(row["created_at"]),
            }
            for row in blocked
        ],
    )


@bp.post("/threats/block")
@login_required
@admin_required
def block_ip():
    body, error = parse_body(BlockIn)
    if error:
        return error
    db.execute(
        """
        insert into blocked_ips (ip, reason, blocked_until, blocked_by)
        values (%s, %s, now() + make_interval(mins => %s::int), %s)
        on conflict (ip) do update
        set reason = excluded.reason,
            blocked_until = excluded.blocked_until,
            blocked_by = excluded.blocked_by
        """,
        (body.ip, body.reason, body.minutes, g.user["id"]),
    )
    audit.record(
        "ip_blocked",
        category="security",
        severity="warn",
        status="blocked",
        actor_id=g.user["id"],
        target=body.ip,
        details={"minutes": body.minutes, "reason": body.reason},
    )
    return jsonify(ok=True)


@bp.post("/threats/unblock")
@login_required
@admin_required
def unblock_ip():
    body, error = parse_body(IpIn)
    if error:
        return error
    removed = db.execute("delete from blocked_ips where ip = %s", (body.ip,))
    audit.record(
        "ip_unblocked",
        category="security",
        severity="info",
        actor_id=g.user["id"],
        target=body.ip,
        details={"removed": removed},
    )
    return jsonify(ok=True, removed=removed)


@bp.get("/users")
@login_required
@admin_required
def list_users():
    rows = db.fetch_all(
        """
        select id, email, full_name, role, failed_logins, locked_until, created_at
        from users
        order by created_at desc
        limit 200
        """
    )
    return jsonify(
        users=[
            {
                "id": str(row["id"]),
                "email": str(row["email"]),
                "full_name": row["full_name"],
                "role": row["role"],
                "failed_logins": row["failed_logins"],
                "locked_until": _iso(row["locked_until"]),
                "created_at": _iso(row["created_at"]),
            }
            for row in rows
        ]
    )


@bp.post("/users/<uuid:user_id>/unlock")
@login_required
@admin_required
def unlock_user(user_id):
    removed = db.execute(
        "update users set failed_logins = 0, locked_until = null where id = %s",
        (user_id,),
    )
    if removed == 0:
        return jsonify(error="not_found"), 404
    audit.record("user_unlocked", actor_id=g.user["id"], target=user_id)
    return jsonify(ok=True)
