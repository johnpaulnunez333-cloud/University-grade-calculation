import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str
    secret_key: str
    allowed_origins: tuple
    gmail_address: str
    gmail_app_password: str
    session_hours: int
    reset_code_minutes: int
    max_login_attempts: int
    lockout_minutes: int
    max_reset_attempts: int


def _required(name):
    value = os.environ.get(name, "").strip()
    if not value:
        raise RuntimeError(f"Missing environment variable: {name}")
    return value


def _optional(name, default=""):
    return os.environ.get(name, default).strip()


def load_settings():
    secret_key = _required("SECRET_KEY")
    if len(secret_key) < 32:
        raise RuntimeError("SECRET_KEY must be at least 32 characters long")
    origins = tuple(
        item.strip().rstrip("/")
        for item in _optional("ALLOWED_ORIGINS").split(",")
        if item.strip()
    )
    return Settings(
        database_url=_required("DATABASE_URL"),
        secret_key=secret_key,
        allowed_origins=origins,
        gmail_address=_optional("GMAIL_ADDRESS"),
        gmail_app_password=_optional("GMAIL_APP_PASSWORD").replace(" ", ""),
        session_hours=int(_optional("SESSION_HOURS", "12")),
        reset_code_minutes=int(_optional("RESET_CODE_MINUTES", "10")),
        max_login_attempts=5,
        lockout_minutes=15,
        max_reset_attempts=5,
    )
