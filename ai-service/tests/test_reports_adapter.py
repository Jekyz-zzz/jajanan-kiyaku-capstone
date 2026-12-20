from datetime import date
from decimal import Decimal
import unittest

from assistant import rupiah
from reports_adapter import adapt_integrated_report

class ReportAdapterTest(unittest.TestCase):
    def sample(self):
        return {"date": "2026-12-16", "outletId": "9", "saleCount": 1, "expenseCount": 1,
                "totalIncomeExact": "350000.75", "totalExpenseExact": "50000.25",
                "discrepancyHistory": [
                    {"id": "1", "outletId": "9", "cashDiscrepancyExact": "-10000.00", "qrisDiscrepancyExact": "0.00"},
                    {"id": "2", "outletId": "9", "cashDiscrepancyExact": "500.00", "qrisDiscrepancyExact": "0.00"},
                ]}

    def test_daily_exact_amounts_and_multiple_closed_sessions(self):
        adapted = adapt_integrated_report(self.sample(), date(2026, 12, 16), "9")
        self.assertTrue(adapted["hasTransactions"])
        self.assertEqual(adapted["netProfit"], Decimal("300000.50"))
        self.assertEqual(rupiah(adapted["netProfit"]), "Rp300.000,50")
        self.assertEqual(adapted["dailyDiscrepancy"], {"cashDiscrepancy": Decimal("-9500.00"), "qrisDiscrepancy": 0})

    def test_missing_value_is_not_zero(self):
        data = self.sample()
        data["discrepancyHistory"][0]["qrisDiscrepancyExact"] = None
        adapted = adapt_integrated_report(data, date(2026, 12, 16), "9")
        self.assertIsNone(adapted["dailyDiscrepancy"]["qrisDiscrepancy"])

    def test_explicit_availability_matches_transaction_counts(self):
        data = self.sample()
        data["hasTransactions"] = True
        self.assertTrue(adapt_integrated_report(data, date(2026, 12, 16), "9")["hasTransactions"])
        data["hasTransactions"] = False
        with self.assertRaises(ValueError):
            adapt_integrated_report(data, date(2026, 12, 16), "9")
        data["saleCount"] = data["expenseCount"] = 0
        self.assertFalse(adapt_integrated_report(data, date(2026, 12, 16), "9")["hasTransactions"])

    def test_wrong_outlet_or_date_does_not_return_data(self):
        for day, outlet in ((date(2026, 12, 15), "9"), (date(2026, 12, 16), "19")):
            with self.assertRaises(ValueError):
                adapt_integrated_report(self.sample(), day, outlet)

    def test_conflicting_history_is_rejected(self):
        data = self.sample()
        data["discrepancyHistory"].append(data["discrepancyHistory"][0])
        with self.assertRaises(ValueError):
            adapt_integrated_report(data, date(2026, 12, 16), "9")
