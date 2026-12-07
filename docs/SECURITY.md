# Security audit status

## Completed checks

- Provider keys are read from environment variables; `.env` is ignored.
- `scripts/security_scan.py` checks tracked files and Git patches for provider-key patterns and exact configured credentials. It reports only labels/paths. Its execution is recorded in `TEST_RESULTS.md`.
- No tracked image, audio, or transcript fixtures were found.
- SQL feedback writes use parameterized queries.
- API middleware enforces CORS, per-IP rate limiting, and request-size limits.
- API responses include `X-Content-Type-Options: nosniff` and restrictive CSP.
- HSTS is intentionally host/TLS configuration, not enabled on local HTTP.

## Required external checks

| Tool | Status | Reason |
| --- | --- | --- |
| `ruff` | PASS in recorded baseline | See `TEST_RESULTS.md`; later changes require fresh lint. |
| `pip-audit` | PASS for direct pinned requirements | `--no-deps --disable-pip` avoids environment upgrades; this does not certify all transitive dependencies. See `TEST_RESULTS.md`. |
| `pnpm audit` | PASS in recorded baseline | Registry connectivity restored; see `TEST_RESULTS.md`. |

The earlier multipart parser advisories were addressed by pinning the audit-recommended fixed version. Provider access failures and remaining UI/Lighthouse failures are tracked in `KNOWN_ISSUES.md`.

No dependency is marked safe merely because an audit could not run.

Live translation requests use the documented SDK timeout and disable automatic
retries, so one budget reservation cannot silently trigger multiple attempts.
This is not complete security certification: encoded audio duration/type handling,
all upload paths and deployment TLS headers still require acceptance work.
Generated TTS cache is distinct from incoming recordings; farmer recordings/images
must not be persisted.
