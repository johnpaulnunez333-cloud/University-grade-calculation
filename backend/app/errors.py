import logging

from flask import jsonify
from werkzeug.exceptions import HTTPException

from . import audit

log = logging.getLogger("errors")

ERROR_CODES = {
    400: "bad_request",
    404: "not_found",
    405: "method_not_allowed",
    413: "payload_too_large",
    415: "unsupported_media_type",
    429: "rate_limited",
}


def register_error_handlers(app):
    @app.errorhandler(HTTPException)
    def handle_http_error(err):
        if err.code == 429:
            audit.record_security("rate_limited", details={"status": 429})
        return jsonify(error=ERROR_CODES.get(err.code, "error")), err.code

    @app.errorhandler(Exception)
    def handle_unexpected_error(err):
        log.exception("Unhandled error")
        audit.record(
            "server_error",
            category="system",
            severity="error",
            status="fail",
            details={"type": type(err).__name__},
        )
        return jsonify(error="server_error"), 500
