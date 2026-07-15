import json
import os
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path

DB_PATH = Path(__file__).parent / "data" / "cache.sqlite3"
CACHE_TTL_SECONDS = int(os.environ.get("CACHE_TTL_DAYS", "7")) * 86400


def init_db() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with _connect() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS cache (
                cache_key TEXT PRIMARY KEY,
                source TEXT NOT NULL,
                query TEXT NOT NULL,
                payload TEXT NOT NULL,
                fetched_at REAL NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS search_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                query TEXT NOT NULL,
                searched_at REAL NOT NULL
            )
            """
        )


@contextmanager
def _connect():
    conn = sqlite3.connect(DB_PATH)
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def cache_get(source: str, query: str):
    key = f"{source}:{query.strip().lower()}"
    with _connect() as conn:
        row = conn.execute(
            "SELECT payload, fetched_at FROM cache WHERE cache_key = ?", (key,)
        ).fetchone()
    if not row:
        return None
    payload, fetched_at = row
    if time.time() - fetched_at > CACHE_TTL_SECONDS:
        return None
    return json.loads(payload)


def cache_set(source: str, query: str, payload) -> None:
    key = f"{source}:{query.strip().lower()}"
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO cache (cache_key, source, query, payload, fetched_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(cache_key) DO UPDATE SET
                payload = excluded.payload,
                fetched_at = excluded.fetched_at
            """,
            (key, source, query, json.dumps(payload), time.time()),
        )


def log_search(query: str) -> None:
    with _connect() as conn:
        conn.execute(
            "INSERT INTO search_history (query, searched_at) VALUES (?, ?)",
            (query, time.time()),
        )


def recent_searches(limit: int = 15):
    with _connect() as conn:
        rows = conn.execute(
            "SELECT query, MAX(searched_at) FROM search_history "
            "GROUP BY query ORDER BY MAX(searched_at) DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [{"query": q, "searched_at": t} for q, t in rows]
