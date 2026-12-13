"""Container healthcheck: exits non-zero unless GET /health succeeds (which also checks the DB)."""

import urllib.request

urllib.request.urlopen("http://localhost:8000/health", timeout=5)
