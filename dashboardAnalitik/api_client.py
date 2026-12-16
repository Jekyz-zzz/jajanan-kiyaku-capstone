"""Read-only HTTP client for Kiyaku Dedicated Analytics API (zero direct DB access)."""

from __future__ import annotations

import base64
from decimal import Decimal, InvalidOperation
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

DEFAULT_BACKEND_INTERNAL_URL = "http://127.0.0.1:5700"
DEFAULT_TIMEOUT_SECONDS = 10.0
DEV_FALLBACK_SERVICE_SECRET = "dev-only-analytics-service-secret-change"


class AnalyticsApiError(RuntimeError):
    """Base error for Dedicated Analytics API calls."""


class AnalyticsAuthError(AnalyticsApiError):
    """Raised on 401/403 or missing gateway session assertion."""


class AnalyticsRateLimitError(AnalyticsApiError):
    """Raised on 429 rate limit."""


class AnalyticsUnavailableError(AnalyticsApiError):
    """Raised on 5xx, timeout, or network failure."""


class AnalyticsResponseError(AnalyticsApiError):
    """Raised on invalid JSON or unexpected API contract."""


def resolve_backend_url() -> str:
    return (os.environ.get("KIYAKU_BACKEND_INTERNAL_URL") or DEFAULT_BACKEND_INTERNAL_URL).strip().rstrip("/")


def resolve_service_secret() -> str:
    secret = (os.environ.get("ANALYTICS_SERVICE_SECRET") or "").strip()
    if secret:
        return secret
    if os.environ.get("ANALYTICS_MODE", "").strip().lower() == "production":
        raise AnalyticsAuthError("ANALYTICS_SERVICE_SECRET belum dikonfigurasi pada mode produksi.")
    return DEV_FALLBACK_SERVICE_SECRET


def sign_service_request(
    method: str,
    path_with_query: str,
    timestamp_ms: int,
    secret: str,
    nonce: str = "",
    gateway_assertion: str = "",
) -> str:
    canonical = f"{timestamp_ms}.{nonce}.{method.upper()}.{path_with_query}.{gateway_assertion}"
    digest = hmac.new(secret.encode("utf-8"), canonical.encode("utf-8"), hashlib.sha256).digest()
    return base64.urlsafe_b64encode(digest).decode("ascii").rstrip("=")


def format_rupiah_exact(value: str | None, unavailable_label: str = "Tidak tersedia") -> str:
    if value is None:
        return unavailable_label
    try:
        dec = Decimal(str(value))
    except (InvalidOperation, ValueError):
        return unavailable_label
    sign = "-" if dec < 0 else ""
    abs_val = abs(dec).quantize(Decimal("0.01"))
    int_part, dec_part = f"{abs_val:.2f}".split(".")
    grouped = f"{int(int_part):,}".replace(",", ".")
    if dec_part == "00":
        return f"{sign}Rp {grouped}"
    return f"{sign}Rp {grouped},{dec_part}"


def _build_query_path(base_path: str, params: dict[str, Any]) -> str:
    cleaned = {k: str(v) for k, v in params.items() if v is not None and str(v).strip() != ""}
    if not cleaned:
        return base_path
    return f"{base_path}?{urlencode(cleaned)}"


def request_analytics_json(
    path: str,
    params: dict[str, Any] | None = None,
    *,
    gateway_assertion: str | None = None,
    backend_url: str | None = None,
    service_secret: str | None = None,
    timeout: float = DEFAULT_TIMEOUT_SECONDS,
) -> dict[str, Any]:
    if not gateway_assertion or not str(gateway_assertion).strip():
        raise AnalyticsAuthError(
            "Sesi gateway Analitik tidak ditemukan atau telah kedaluwarsa. Muat ulang dari halaman Analitik Kiyaku."
        )

    base_url = (backend_url or resolve_backend_url()).rstrip("/")
    secret = service_secret or resolve_service_secret()
    assertion_str = str(gateway_assertion).strip()
    path_with_query = _build_query_path(path, params or {})
    full_url = f"{base_url}{path_with_query}"
    ts_ms = int(time.time() * 1000)
    nonce = secrets.token_urlsafe(16)
    signature = sign_service_request("GET", path_with_query, ts_ms, secret, nonce, assertion_str)

    req = Request(
        full_url,
        method="GET",
        headers={
            "Accept": "application/json",
            "X-Analytics-Service-Timestamp": str(ts_ms),
            "X-Analytics-Service-Nonce": nonce,
            "X-Analytics-Service-Signature": signature,
            "X-Analytics-Gateway-Assertion": assertion_str,
        },
    )

    try:
        with urlopen(req, timeout=timeout) as resp:
            raw_body = resp.read().decode("utf-8")
    except HTTPError as exc:
        if exc.code in (401, 403):
            raise AnalyticsAuthError(f"Akses Analytics API ditolak (HTTP {exc.code}).") from exc
        if exc.code == 429:
            raise AnalyticsRateLimitError("Terlalu banyak permintaan ke Analytics API (HTTP 429).") from exc
        if exc.code >= 500:
            raise AnalyticsUnavailableError(f"Layanan Analytics API mengalami gangguan (HTTP {exc.code}).") from exc
        raise AnalyticsResponseError(f"Permintaan Analytics API tidak valid (HTTP {exc.code}).") from exc
    except (URLError, TimeoutError, OSError) as exc:
        raise AnalyticsUnavailableError("Tidak dapat terhubung ke Backend Analytics API (timeout / jaringan).") from exc

    try:
        payload = json.loads(raw_body)
    except json.JSONDecodeError as exc:
        raise AnalyticsResponseError("Respons Analytics API bukan JSON yang valid.") from exc

    if not isinstance(payload, dict) or payload.get("success") is not True or "data" not in payload:
        raise AnalyticsResponseError("Format respons Analytics API tidak sesuai kontrak.")

    return payload["data"]


def fetch_overview(
    start_date: str | None = None,
    end_date: str | None = None,
    outlet_id: str | None = None,
    **kwargs: Any,
) -> dict[str, Any]:
    return request_analytics_json(
        "/api/v1/analytics/overview",
        {"startDate": start_date, "endDate": end_date, "outletId": outlet_id},
        **kwargs,
    )


def fetch_daily_series(
    start_date: str | None = None,
    end_date: str | None = None,
    outlet_id: str | None = None,
    **kwargs: Any,
) -> dict[str, Any]:
    return request_analytics_json(
        "/api/v1/analytics/daily-series",
        {"startDate": start_date, "endDate": end_date, "outletId": outlet_id},
        **kwargs,
    )


def fetch_products(
    start_date: str | None = None,
    end_date: str | None = None,
    outlet_id: str | None = None,
    limit: int = 100,
    offset: int = 0,
    **kwargs: Any,
) -> dict[str, Any]:
    return request_analytics_json(
        "/api/v1/analytics/products",
        {
            "startDate": start_date,
            "endDate": end_date,
            "outletId": outlet_id,
            "limit": limit,
            "offset": offset,
        },
        **kwargs,
    )
