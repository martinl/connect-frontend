# OpenAPI Specification

Shared OpenAPI 3.1.0 snapshot for `connect-backend API` v2.0.0 (`https://api-test.muuga.casa/openapi.json`).

## Refreshing the Snapshot

```bash
curl -sS https://api-test.muuga.casa/openapi.json -o openapi/openapi.json
cd apps/web && npm run api:codegen
```
