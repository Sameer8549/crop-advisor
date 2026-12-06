# Crop Advisor contributor rules

- Commit every logical step with a conventional commit message and push it. Never leave work uncommitted.
- Keep `/PROGRESS.md` as the checklist of all phases, update it after each phase, and commit the update so a new session can resume.
- Never deploy. Do not run Zoho Catalyst, Docker push, or any cloud deploy command, and do not log in to any cloud service. Prepare deployment files only.
- Never commit secrets, `.env` files, audio, images, or the design zip. Read keys only from environment variables.
- Never invent agronomy data. Mark every unverified agronomy value `TODO-VERIFY` and include a source field.
- Never call provider APIs in tests; use mocks. Keep live smoke tests behind `pytest -m live` and only run them when keys exist.
- After every phase, run tests, lint, and the frontend build; fix failures before moving on. If blocked, document it in `PROGRESS.md`, continue where possible, and report it.
- Read current provider documentation before using provider APIs. Use `https://docs.sarvam.ai/api/llms.txt` and `https://docs.gnani.ai/`; do not guess parameters. Python SDKs are `sarvamai` and `gnani-vachana`.
