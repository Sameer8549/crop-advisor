# Security audit status

## Completed checks

- Provider keys are read from environment variables; `.env` is ignored.
- Current-tree and Git-history regex scans found no provider-key patterns.
- No tracked image, audio, or transcript fixtures were found.
- SQL feedback writes use parameterized queries.
- API middleware enforces CORS, per-IP rate limiting, and request-size limits.
- API responses include `X-Content-Type-Options: nosniff` and restrictive CSP.
- HSTS is intentionally host/TLS configuration, not enabled on local HTTP.

## Required external checks

| Tool | Status | Reason |
| --- | --- | --- |
| `ruff` | BLOCKED | Not installed in the active Python environment; install command is in `docs/RUN_ON_LAPTOP.md`. |
| `pip-audit` | BLOCKED | Installed successfully, but the advisory-service run did not complete in this environment; command is recorded in the runbook. |
| `pnpm audit` | BLOCKED | Lockfile exists, but registry DNS/package access returned `ENOTFOUND`; command is recorded in the runbook. |

No dependency is marked safe merely because an audit could not run.
