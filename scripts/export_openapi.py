"""Prints the API's OpenAPI schema to stdout for web's `npm run generate:api`; needs no server or database."""

import json

from backlog import app

# backlog.app is the CORS-wrapped ASGI app; the FastAPI instance is its .app.
print(json.dumps(app.app.openapi()))
