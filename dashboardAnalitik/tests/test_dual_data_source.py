"""Isolation and regression tests for Dual Data Source Architecture (Preview vs Production)."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

DASHBOARD_DIR = Path(__file__).resolve().parents[1]
if str(DASHBOARD_DIR) not in sys.path:
    sys.path.insert(0, str(DASHBOARD_DIR))

import api_client  # noqa: E402
import data_source  # noqa: E402


class TestDualDataSourceIsolation(unittest.TestCase):
    def test_1_preview_loads_verified_aggregate_dataset_without_pii(self):
        env = {"ANALYTICS_MODE": "preview", "ANALYTICS_DATA_SOURCE": "preview_dataset"}
        with patch("data_source.fetch_overview") as mock_api, patch("db.fetch_analytics_entries") as mock_db:
            bundle = data_source.load_dashboard_data("2026-01-05", "2026-04-17", env=env)
            mock_api.assert_not_called()
            mock_db.assert_not_called()

        self.assertEqual(bundle["sourceMode"], "preview_dataset")
        overview = bundle["overview"]
        self.assertEqual(overview["meta"]["dataSource"], "PREVIEW_DATASET")
        self.assertGreater(overview["sales"]["saleCount"], 0)
        self.assertIsNone(overview["sales"]["platformFeeExact"])
        self.assertIsNone(overview["profitability"]["totalHppExact"])
        self.assertIsNone(overview["profitability"]["grossProfitExact"])
        self.assertIsNone(overview["expenses"]["internalExpensesExact"])
        self.assertIsNone(overview["expenses"]["externalExpensesExact"])
        self.assertIsNotNone(overview["expenses"]["totalExpensesExact"])
        self.assertTrue(len(overview["byOutlet"]) >= 3)
        self.assertTrue(len(overview["byExpenseCategory"]) >= 3)
        self.assertTrue(len(bundle["daily"]["series"]) > 0)
        self.assertEqual(bundle["products"]["items"], [])

    def test_2_production_uses_dedicated_analytics_api(self):
        env = {"ANALYTICS_MODE": "production", "ANALYTICS_DATA_SOURCE": "api"}
        fake_ov = {"sales": {"grossSalesExact": "607000.00"}, "expenses": {}, "profitability": {}}
        fake_daily = {"series": [{"date": "2026-12-16", "grossSalesExact": "607000.00", "netSalesExact": "607000.00", "grossProfitExact": "200000.00"}]}
        fake_prod = {"items": []}

        with (
            patch("data_source.fetch_overview", return_value=fake_ov) as m_ov,
            patch("data_source.fetch_daily_series", return_value=fake_daily) as m_dl,
            patch("data_source.fetch_products", return_value=fake_prod) as m_pr,
            patch("data_source.load_preview_dataset") as m_prev,
        ):
            bundle = data_source.load_dashboard_data(
                "2026-12-01",
                "2026-12-16",
                gateway_assertion="valid-assertion",
                env=env,
            )
            m_ov.assert_called_once()
            m_dl.assert_called_once()
            m_pr.assert_called_once()
            m_prev.assert_not_called()

        self.assertEqual(bundle["sourceMode"], "api")
        self.assertEqual(bundle["overview"]["sales"]["grossSalesExact"], "607000.00")

    def test_3_preview_missing_or_pii_dataset_raises_clear_error(self):
        env = {"ANALYTICS_MODE": "preview", "ANALYTICS_DATA_SOURCE": "preview_dataset"}
        missing_path = DASHBOARD_DIR / "does_not_exist_preview.csv"
        with self.assertRaises(data_source.PreviewDatasetError):
            data_source.load_dashboard_data("2026-01-05", "2026-04-17", env=env, dataset_path=missing_path)

        with tempfile.TemporaryDirectory() as tmp_dir:
            pii_csv = Path(tmp_dir) / "pii.csv"
            pii_csv.write_text(
                "TANGGAL,URAIAN,PEMASUKAN_ANALISIS,PENGELUARAN_ANALISIS,KATEGORI_TRANSAKSI,LOKASI_PENJUALAN,FLAG_PENDAPATAN_PENJUALAN,FLAG_ADA_PENGELUARAN,email\n"
                "2026-01-09,PENJUALAN,100000,0,Pendapatan Penjualan,Rumah,True,False,user@example.com\n",
                encoding="utf-8",
            )
            with self.assertRaises(data_source.PreviewDatasetError):
                data_source.load_dashboard_data("2026-01-01", "2026-01-31", env=env, dataset_path=pii_csv)

    def test_4_production_without_api_or_assertion_raises_clear_error(self):
        env = {"ANALYTICS_MODE": "production", "ANALYTICS_DATA_SOURCE": "api"}
        with self.assertRaises(api_client.AnalyticsAuthError):
            data_source.load_dashboard_data("2026-12-01", "2026-12-16", gateway_assertion=None, env=env)

    def test_5_cross_configurations_are_rejected_fail_closed(self):
        invalid_envs = [
            {"ANALYTICS_MODE": "production", "ANALYTICS_DATA_SOURCE": "preview_dataset"},
            {"ANALYTICS_MODE": "preview", "ANALYTICS_DATA_SOURCE": "api"},
            {"ANALYTICS_MODE": "preview", "ANALYTICS_DATA_SOURCE": "preview_dataset", "DATABASE_URL": "postgres://prod"},
            {"ANALYTICS_MODE": "preview", "ANALYTICS_DATA_SOURCE": "preview_dataset", "ANALYTICS_SERVICE_SECRET": "secret"},
            {"ANALYTICS_MODE": "preview", "ANALYTICS_DATA_SOURCE": "preview_dataset", "KIYAKU_BACKEND_INTERNAL_URL": "http://prod:5700"},
            {"ANALYTICS_MODE": "invalid_mode", "ANALYTICS_DATA_SOURCE": "api"},
            {"ANALYTICS_MODE": "production", "ANALYTICS_DATA_SOURCE": "csv"},
            {},  # Default fail-closed -> production + api (never preview_dataset)
        ]
        for idx, env in enumerate(invalid_envs[:-1]):
            with self.subTest(case=idx, env=env):
                with self.assertRaises(data_source.DataSourceConfigError):
                    data_source.resolve_data_source_config(env)

        default_cfg = data_source.resolve_data_source_config(invalid_envs[-1])
        self.assertEqual(default_cfg.mode, "production")
        self.assertEqual(default_cfg.data_source, "api")

        # TEST_DATABASE_URL in developer OS env must not false-positive in preview_dataset mode
        preview_with_test_db = {
            "ANALYTICS_MODE": "preview",
            "ANALYTICS_DATA_SOURCE": "preview_dataset",
            "TEST_DATABASE_URL": "postgres://kiyaku_app:pw@localhost:5432/kiyaku_testing",
        }
        cfg = data_source.resolve_data_source_config(preview_with_test_db)
        self.assertEqual(cfg.data_source, "preview_dataset")

    def test_6_no_automatic_fallback_from_api_to_preview_dataset(self):
        env = {"ANALYTICS_MODE": "production", "ANALYTICS_DATA_SOURCE": "api"}
        with (
            patch("data_source.fetch_overview", side_effect=api_client.AnalyticsUnavailableError("API down")),
            patch("data_source.load_preview_dataset") as mock_preview,
        ):
            with self.assertRaises(api_client.AnalyticsUnavailableError):
                data_source.load_dashboard_data("2026-12-01", "2026-12-16", gateway_assertion="tok", env=env)
            mock_preview.assert_not_called()

    def test_7_preview_never_invokes_network_or_production_api(self):
        env = {"ANALYTICS_MODE": "preview", "ANALYTICS_DATA_SOURCE": "preview_dataset"}
        with patch("api_client.urlopen", side_effect=AssertionError("Network access forbidden in preview")):
            bundle = data_source.load_dashboard_data("2026-01-05", "2026-04-17", outlet_id="Kerkof", env=env)
        self.assertEqual(bundle["sourceMode"], "preview_dataset")
        self.assertEqual(len(bundle["overview"]["byOutlet"]), 1)
        self.assertEqual(bundle["overview"]["byOutlet"][0]["outletName"], "Kerkof")


if __name__ == "__main__":
    unittest.main()
