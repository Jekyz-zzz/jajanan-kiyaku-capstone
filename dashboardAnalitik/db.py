"""Direct PostgreSQL access is disabled for Kiyaku Analytics Dashboard.

All analytics data must be fetched via the authenticated Backend Dedicated Analytics API
(`dashboardAnalitik/api_client.py`).
"""

from __future__ import annotations


class DatabaseAccessDisabledError(RuntimeError):
    """Raised when legacy direct PostgreSQL access is invoked."""


def fetch_analytics_entries(*_args, **_kwargs):
    raise DatabaseAccessDisabledError(
        "Akses PostgreSQL langsung dari Streamlit telah dinonaktifkan. Gunakan Dedicated Analytics API."
    )
