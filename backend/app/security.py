import hashlib
import hmac
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

_hasher = PasswordHasher(time_cost=2, memory_cost=19456, parallelism=1)
_DUMMY_HASH = _hasher.hash(secrets.token_urlsafe(32))
_key = b""


def init_secret(value):
    global _key
    _key = value.encode()


def hash_password(password):
    return _hasher.hash(password)


def verify_password(stored_hash, password):
    try:
        return _hasher.verify(stored_hash, password)
    except (VerificationError, InvalidHashError):
        return False


def dummy_verify(password):
    verify_password(_DUMMY_HASH, password)


def new_token():
    return secrets.token_urlsafe(32)


def token_digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def new_reset_code():
    return f"{secrets.randbelow(1000000):06d}"


def code_digest(user_id, code):
    return hmac.new(_key, f"{user_id}:{code}".encode(), hashlib.sha256).hexdigest()


def constant_time_equals(left, right):
    return hmac.compare_digest(left.encode(), right.encode())
