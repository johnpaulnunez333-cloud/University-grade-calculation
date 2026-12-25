import logging

from flask import Flask, jsonify
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix

from . import db, security
from .config import load_settings
from .errors import register_error_handlers
from .extensions import limiter
from .headers import register_security_headers
from .shield import register_shield


def create_app():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    settings = load_settings()

    app = Flask(__name__)
    app.config.update(MAX_CONTENT_LENGTH=16 * 1024, SETTINGS=settings)
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    security.init_secret(settings.secret_key)
    db.init_pool(settings.database_url)

    CORS(
        app,
        origins=list(settings.allowed_origins),
        methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
        max_age=600,
    )
    limiter.init_app(app)

    from .auth import bp as auth_bp
    from .admin import bp as admin_bp
    from .grades import bp as grades_bp

    app.register_blueprint(auth_bp, url_prefix="/api/v1/auth")
    app.register_blueprint(grades_bp, url_prefix="/api/v1")
    app.register_blueprint(admin_bp, url_prefix="/api/v1/admin")
    register_error_handlers(app)
    register_security_headers(app)
    register_shield(app)

    @app.get("/api/v1/health")
    def health():
        return jsonify(status="ok")

    return app
