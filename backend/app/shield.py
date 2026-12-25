import re

from flask import jsonify, request

from . import audit

SENSITIVE_FIELDS = frozenset({"password", "new_password", "confirm"})

RULES = (
    ("sql_injection", re.compile(r"union\s+(all\s+)?select\b", re.IGNORECASE)),
    ("sql_injection", re.compile(r"\bor\s+1\s*=\s*1\b", re.IGNORECASE)),
    ("sql_injection", re.compile(r";\s*(drop|delete|truncate|alter)\s+", re.IGNORECASE)),
    ("sql_injection", re.compile(r"\bpg_sleep\s*\(", re.IGNORECASE)),
    ("xss", re.compile(r"<\s*script\b", re.IGNORECASE)),
    ("xss", re.compile(r"javascript\s*:", re.IGNORECASE)),
    ("xss", re.compile(r"\bon(load|error|click|mouseover)\s*=", re.IGNORECASE)),
    ("path_traversal", re.compile(r"\.\./")),
)


def _strings(value):
    if isinstance(value, dict):
        for key, item in value.items():
            if str(key).lower() not in SENSITIVE_FIELDS:
                yield from _strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from _strings(item)
    elif isinstance(value, str):
        yield value


def _find_rule(texts):
    for text in texts:
        for rule, pattern in RULES:
            if pattern.search(text):
                return rule
    return None


def register_shield(app):
    @app.before_request
    def block_known_threats():
        if request.method == "OPTIONS":
            return None
        if audit.is_blocked(audit.client_ip()):
            return jsonify(error="forbidden"), 403
        return None

    @app.before_request
    def inspect_input():
        if request.method == "OPTIONS":
            return None
        candidates = list(request.args.values())
        if request.is_json:
            candidates.extend(_strings(request.get_json(silent=True)))
        rule = _find_rule(candidates)
        if rule:
            audit.record_security("suspicious_input", details={"rule": rule})
            return jsonify(error="request_blocked"), 400
        return None
