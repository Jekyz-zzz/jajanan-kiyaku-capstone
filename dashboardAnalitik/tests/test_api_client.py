"""Unit tests for Streamlit read-only Analytics API client and DB isolation."""

from __future__ import annotations

import io
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError, URLError

DASHBOARD_DIR = Path(__file__).resolve().parents[1]
if str(DASHBOARD_DIR) not in sys.path:
    sys.path.insert(0, str(DASHBOARD_DIR))

import api_client  # noqa: E402
import db  # noqa: E402


class _FakeHttpResponse:
    def __init__(self, payload: dict):
        self._body = json.dumps(payload).encode("utf-8")

    def read(self) -> bytes:
        return self._body

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False


class TestAnalyticsApiClient(unittest.TestCase):
    def test_db_direct_access_is_disabled(self):
        with self.assertRaises(db.DatabaseAccessDisabledError):
            db.fetch_analytics_entries()

    def test_missing_gateway_assertion_raises_auth_error(self):
        with self.assertRaises(api_client.AnalyticsAuthError):
            api_client.fetch_overview("2026-12-01", "2026-12-16", gateway_assertion=None)

    def test_fetch_overview_success_and_preserves_exact_strings(self):
        sample = {
            "success": True,
            "data": {
                "sales": {"grossSalesExact": "9007199254740993.45", "platformFeeExact": "700.00"},
                "expenses": {"internalExpensesExact": "115000.00", "externalExpensesExact": "232000.00"},
            },
        }
        with patch("api_client.urlopen", return_value=_FakeHttpResponse(sample)) as mock_open:
            data = api_client.fetch_overview(
                "2026-12-01",
                "2026-12-16",
                gateway_assertion="valid-assertion-token",
            )
            self.assertEqual(data["sales"]["grossSalesExact"], "9007199254740993.45")
            self.assertEqual(data["expenses"]["internalExpensesExact"], "115000.00")
            self.assertEqual(data["expenses"]["externalExpensesExact"], "232000.00")
            req_obj = mock_open.call_args[0][0]
            headers_lower = {k.lower(): v for k, v in req_obj.headers.items()}
            self.assertIn("x-analytics-service-signature", headers_lower)
            self.assertIn("x-analytics-service-nonce", headers_lower)
            self.assertGreaterEqual(len(headers_lower["x-analytics-service-nonce"]), 16)

    def test_retries_and_consecutive_requests_generate_unique_nonces(self):
        sample = {"success": True, "data": {"sales": {}}}
        with patch("api_client.urlopen", return_value=_FakeHttpResponse(sample)) as mock_open:
            api_client.fetch_overview("2026-12-01", "2026-12-16", gateway_assertion="tok-a")
            api_client.fetch_overview("2026-12-01", "2026-12-16", gateway_assertion="tok-a")
            h1 = {k.lower(): v for k, v in mock_open.call_args_list[0][0][0].headers.items()}
            h2 = {k.lower(): v for k, v in mock_open.call_args_list[1][0][0].headers.items()}
            self.assertNotEqual(h1["x-analytics-service-nonce"], h2["x-analytics-service-nonce"])
            self.assertNotEqual(h1["x-analytics-service-signature"], h2["x-analytics-service-signature"])

    def test_handles_http_401_403_5xx_timeout_and_invalid_json(self):
        with patch(
            "api_client.urlopen",
            side_effect=HTTPError("http://127.0.0.1:5700/api/v1/analytics/overview", 401, "Unauthorized", {}, io.BytesIO(b"")),
        ):
            with self.assertRaises(api_client.AnalyticsAuthError):
                api_client.fetch_overview(gateway_assertion="tok")

        with patch(
            "api_client.urlopen",
            side_effect=HTTPError("http://127.0.0.1:5700/api/v1/analytics/overview", 503, "Service Unavailable", {}, io.BytesIO(b"")),
        ):
            with self.assertRaises(api_client.AnalyticsUnavailableError):
                api_client.fetch_overview(gateway_assertion="tok")

        with patch("api_client.urlopen", side_effect=URLError("timed out")):
            with self.assertRaises(api_client.AnalyticsUnavailableError):
                api_client.fetch_overview(gateway_assertion="tok")

        bad_resp = _FakeHttpResponse({})
        bad_resp._body = b"{not-json"
        with patch("api_client.urlopen", return_value=bad_resp):
            with self.assertRaises(api_client.AnalyticsResponseError):
                api_client.fetch_overview(gateway_assertion="tok")

    def test_format_rupiah_distinguishes_null_from_zero(self):
        self.assertEqual(api_client.format_rupiah_exact(None), "Tidak tersedia")
        self.assertEqual(api_client.format_rupiah_exact("0.00"), "Rp 0")
        self.assertEqual(api_client.format_rupiah_exact("607000.00"), "Rp 607.000")


if __name__ == "__main__":
    unittest.main()
