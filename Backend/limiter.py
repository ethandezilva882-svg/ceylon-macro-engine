"""
Backend/limiter.py

Shared rate limiter for the auth endpoints (pre-deploy checklist, High item).

Limits are per client IP and kept in memory, so they reset when the process
restarts and are NOT shared between workers. That is fine for the planned
single-worker deployment. If this ever runs with more than one worker, point
the limiter at Redis instead.

Behind Nginx, every request looks like it comes from the proxy's IP unless
uvicorn is started with --proxy-headers and --forwarded-allow-ips set to the
proxy. Without that, all users share one bucket. Only trust the forwarded
header from a proxy you control, otherwise anyone can fake their IP and walk
around the limit.

Set RATE_LIMIT_ENABLED=false in .env to turn limits off for local dev.
"""

import os

from fastapi import Request
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

LOGIN_LIMIT = "5/minute"
REGISTER_LIMIT = "3/hour"

limiter = Limiter(
    key_func=get_remote_address,
    enabled=os.getenv("RATE_LIMIT_ENABLED", "true").strip().lower() != "false",
)


def rate_limit_exceeded_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    """429 in the same {"detail": ...} shape as every other API error."""
    # Full window length: never tells the client to retry too early.
    retry_after = int(exc.limit.limit.get_expiry())
    return JSONResponse(
        status_code=429,
        content={"detail": "Too many attempts. Please wait a while and try again."},
        headers={"Retry-After": str(retry_after)},
    )
