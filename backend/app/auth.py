import threading
from datetime import datetime, timezone

import psycopg
from flask import Blueprint, current_app, g, jsonify

from . import audit, db, mailer, security
from .extensions import limiter
from .guards import login_required, parse_body
from .validators import ForgotIn, LoginIn, ResetIn, SignupIn

bp = Blueprint("auth", __name__)


def _settings():
    return current_app.config["SETTINGS"]


def _public_user(row):
    return {
        "id": str(row["id"]),
        "full_name": row["full_name"],
        "email": str(row["email"]),
        "role": row["role"],
    }


def _issue_session(user_id):
    token = security.new_token()
    db.execute("delete from sessions where expires_at <= now()")
    db.execute(
        "insert into sessions (user_id, token_hash, expires_at) "
        "values (%s, %s, now() + make_interval(hours => %s::int))",
        (user_id, security.token_digest(token), _settings().session_hours),
    )
    return token


def _invalid_credentials():
    return jsonify(error="invalid_credentials"), 401


def _invalid_code():
    return jsonify(error="invalid_or_expired_code"), 400


@bp.post("/signup")
@limiter.limit("5 per minute")
def signup():
    body, error = parse_body(SignupIn)
    if error:
        return error
    email = str(body.email).lower()
    try:
        row = db.fetch_one(
            "insert into users (full_name, email, password_hash) "
            "values (%s, %s, %s) returning id, full_name, email, role",
            (body.full_name, email, security.hash_password(body.password)),
        )
    except psycopg.errors.UniqueViolation:
        audit.record("signup_rejected", status="fail", details={"reason": "email_taken"})
        return jsonify(error="email_taken"), 409
    token = _issue_session(row["id"])
    audit.record("signup", actor_id=row["id"])
    return jsonify(token=token, user=_public_user(row)), 201


@bp.post("/login")
@limiter.limit("10 per minute")
def login():
    body, error = parse_body(LoginIn)
    if error:
        return error
    settings = _settings()
    email = str(body.email).lower()
    user = db.fetch_one(
        "select id, full_name, email, role, password_hash, failed_logins, locked_until "
        "from users where email = %s",
        (email,),
    )
    if user is None:
        security.dummy_verify(body.password)
        audit.record_security("login_failed", details={"reason": "unknown_account"})
        return _invalid_credentials()

    if user["locked_until"] and user["locked_until"] > datetime.now(timezone.utc):
        audit.record_security("login_while_locked", actor_id=user["id"])
        return jsonify(error="account_locked"), 423

    if not security.verify_password(user["password_hash"], body.password):
        db.execute(
            """
            update users
            set failed_logins = failed_logins + 1,
                locked_until = case
                    when failed_logins + 1 >= %s::int
                        then now() + make_interval(mins => %s::int)
                    else locked_until
                end
            where id = %s
            """,
            (settings.max_login_attempts, settings.lockout_minutes, user["id"]),
        )
        audit.record_security("login_failed", actor_id=user["id"], details={"reason": "bad_password"})
        if user["failed_logins"] + 1 >= settings.max_login_attempts:
            audit.record_security("account_locked", actor_id=user["id"], severity="critical")
        return _invalid_credentials()

    db.execute(
        "update users set failed_logins = 0, locked_until = null where id = %s",
        (user["id"],),
    )
    token = _issue_session(user["id"])
    audit.record("login_success", actor_id=user["id"])
    return jsonify(token=token, user=_public_user(user))


@bp.post("/logout")
@login_required
def logout():
    db.execute("delete from sessions where token_hash = %s", (g.token_digest,))
    audit.record("logout", actor_id=g.user["id"])
    return jsonify(ok=True)


@bp.get("/me")
@login_required
def me():
    return jsonify(user=_public_user(g.user))


@bp.post("/forgot")
@limiter.limit("3 per minute")
def forgot():
    body, error = parse_body(ForgotIn)
    if error:
        return error
    settings = _settings()
    email = str(body.email).lower()
    user = db.fetch_one("select id, full_name, email from users where email = %s", (email,))
    if user is not None:
        code = security.new_reset_code()
        with db.connection() as conn:
            conn.execute(
                "update reset_codes set used = true where user_id = %s and used = false",
                (user["id"],),
            )
            conn.execute(
                "insert into reset_codes (user_id, code_hash, expires_at) "
                "values (%s, %s, now() + make_interval(mins => %s::int))",
                (user["id"], security.code_digest(user["id"], code), settings.reset_code_minutes),
            )
        threading.Thread(
            target=mailer.send_reset_code,
            args=(settings, user["email"], user["full_name"], code, settings.reset_code_minutes),
            daemon=True,
        ).start()
    audit.record("recovery_requested", actor_id=user["id"] if user else None)
    return jsonify(message="If this email is registered, a recovery code has been sent."), 200


@bp.post("/reset")
@limiter.limit("10 per minute")
def reset():
    body, error = parse_body(ResetIn)
    if error:
        return error
    settings = _settings()
    email = str(body.email).lower()
    user = db.fetch_one("select id from users where email = %s", (email,))
    if user is None:
        audit.record_security("recovery_code_invalid", details={"reason": "unknown_account"})
        return _invalid_code()

    outcome = "invalid"
    reason = "no_active_code"
    with db.connection() as conn:
        code_row = conn.execute(
            """
            select id, code_hash, attempts
            from reset_codes
            where user_id = %s and used = false and expires_at > now()
            order by created_at desc
            limit 1
            """,
            (user["id"],),
        ).fetchone()
        if code_row is not None and code_row["attempts"] < settings.max_reset_attempts:
            expected = security.code_digest(user["id"], body.code)
            if security.constant_time_equals(expected, code_row["code_hash"]):
                conn.execute("update reset_codes set used = true where id = %s", (code_row["id"],))
                conn.execute(
                    "update users set password_hash = %s, failed_logins = 0, locked_until = null where id = %s",
                    (security.hash_password(body.new_password), user["id"]),
                )
                conn.execute("delete from sessions where user_id = %s", (user["id"],))
                outcome = "ok"
            else:
                conn.execute(
                    "update reset_codes set attempts = attempts + 1 where id = %s",
                    (code_row["id"],),
                )
                reason = "wrong_code"

    if outcome == "ok":
        audit.record("password_reset", actor_id=user["id"])
        return jsonify(message="Your password has been reset. Please log in again."), 200

    audit.record_security("recovery_code_invalid", actor_id=user["id"], details={"reason": reason})
    return _invalid_code()
