from contextlib import contextmanager

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

_pool = None


def _configure(conn):
    conn.prepare_threshold = None


def init_pool(conninfo):
    global _pool
    _pool = ConnectionPool(
        conninfo=conninfo,
        min_size=1,
        max_size=10,
        kwargs={"row_factory": dict_row},
        configure=_configure,
        check=ConnectionPool.check_connection,
        max_idle=60,
        max_lifetime=1800,
        timeout=15,
        open=True,
    )


def close_pool():
    if _pool is not None:
        _pool.close()


@contextmanager
def connection():
    with _pool.connection() as conn:
        yield conn


def fetch_one(sql, params=()):
    with connection() as conn:
        return conn.execute(sql, params).fetchone()


def fetch_all(sql, params=()):
    with connection() as conn:
        return conn.execute(sql, params).fetchall()


def execute(sql, params=()):
    with connection() as conn:
        return conn.execute(sql, params).rowcount


def pool_stats():
    if _pool is None:
        return {"pool_size": 0, "pool_available": 0, "requests_waiting": 0}
    stats = _pool.get_stats()
    return {
        "pool_size": stats.get("pool_size", 0),
        "pool_available": stats.get("pool_available", 0),
        "requests_waiting": stats.get("requests_waiting", 0),
    }
