import json
import logging

from flask import request

from . import db

log = logging.getLogger("audit")

AUTO_BLOCK_EVENTS = frozenset({"login_failed", "suspicious_input", "rate_limited", "forbidden_admin_access"})
AUTO_BLOCK_THRESHOLD = 25
AUTO_BLOCK_WINDOW_MINUTES = 15
AUTO_BLOCK_MINUTES = 30


def client_ip():
    return (request.remote_addr or "unknown")[:45]


def _client_agent():
    return (request.headers.get("User-Agent") or "")[:200]


def record(action, *, category="activity", severity="info", status="ok", actor_id=None, target=None, details=None):
    try:
        db.execute(
            """
            insert into audit_logs
                (category, severity, status, action, actor_id, ip, user_agent, method, path, target, details)
            values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)
            """,
            (
                category,
                severity,
                status,
                action[:60],
                actor_id,
                client_ip(),
                _client_agent(),
                request.method,
                request.path[:200],
                None if target is None else str(target)[:120],
                json.dumps(details or {}, default=str),
            ),
        )
    except Exception:
        log.exception("Failed to write audit log")


def record_security(action, *, severity="warn", actor_id=None, details=None):
    record(action, category="security", severity=severity, status="flagged", actor_id=actor_id, details=details)
    if action in AUTO_BLOCK_EVENTS:
        _auto_block_if_needed(client_ip())


def _auto_block_if_needed(ip):
    try:
        row = db.fetch_one(
            """
            select count(*) as total
            from audit_logs
            where category = 'security'
              and ip = %s
              and created_at > now() - make_interval(mins => %s::int)
            """,
            (ip, AUTO_BLOCK_WINDOW_MINUTES),
        )
        if row and row["total"] >= AUTO_BLOCK_THRESHOLD:
            db.execute(
                """
                insert into blocked_ips (ip, reason, blocked_until)
                values (%s, %s, now() + make_interval(mins => %s::int))
                on conflict (ip) do update
                set reason = excluded.reason, blocked_until = excluded.blocked_until
                """,
                (ip, "automatic: threshold reached", AUTO_BLOCK_MINUTES),
            )
            record(
                "ip_auto_blocked",
                category="security",
                severity="critical",
                status="blocked",
                target=ip,
                details={"events_in_window": row["total"], "minutes": AUTO_BLOCK_MINUTES},
            )
    except Exception:
        log.exception("Auto-block check failed")


def is_blocked(ip):
    row = db.fetch_one(
        "select 1 as blocked from blocked_ips where ip = %s and blocked_until > now()",
        (ip,),
    )
    return row is not None
