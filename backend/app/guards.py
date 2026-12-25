from functools import wraps

from flask import g, jsonify, request
from pydantic import ValidationError

from . import audit, db, security


def parse_body(model):
    if not request.is_json:
        return None, (jsonify(error="unsupported_media_type"), 415)
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return None, (jsonify(error="invalid_body"), 400)
    try:
        return model.model_validate(data), None
    except ValidationError as exc:
        details = [str(item["msg"]).replace("Value error, ", "") for item in exc.errors()]
        return None, (jsonify(error="validation_failed", details=details), 400)


def login_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        header = request.headers.get("Authorization", "")
        token = header[len("Bearer "):].strip() if header.startswith("Bearer ") else ""
        if not token or len(token) > 128:
            if header:
                audit.record_security("unauthorized_access", details={"reason": "malformed_token"})
            return jsonify(error="unauthorized"), 401
        digest = security.token_digest(token)
        row = db.fetch_one(
            """
            select u.id, u.full_name, u.email, u.role
            from sessions s
            join users u on u.id = s.user_id
            where s.token_hash = %s and s.expires_at > now()
            """,
            (digest,),
        )
        if row is None:
            audit.record_security("unauthorized_access", details={"reason": "invalid_or_expired_token"})
            return jsonify(error="unauthorized"), 401
        g.user = row
        g.token_digest = digest
        return view(*args, **kwargs)

    return wrapper


def admin_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        if g.user.get("role") != "admin":
            audit.record_security("forbidden_admin_access", actor_id=g.user["id"])
            return jsonify(error="forbidden"), 403
        return view(*args, **kwargs)

    return wrapper
