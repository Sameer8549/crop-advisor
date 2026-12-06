# Deployment preparation (not executed)

This repository contains preparation files only. No deployment command has been run.

## Backend: Catalyst AppSail

The backend includes `backend/run.py`, `backend/requirements.txt`, `backend/Dockerfile`, and `backend/app-config.json`. The startup command is `sh -c 'python3 run.py'`; `run.py` reads `X_ZOHO_CATALYST_LISTEN_PORT` and falls back to `9000`. This follows the current AppSail guidance that startup commands may need a shell for environment expansion and that port 9000 is the default.

Prepare manually:

1. Create/configure an AppSail service using the `backend` directory.
2. Set `FRONTEND_ORIGIN`, `DB_PATH`, and only the provider keys required by enabled features.
3. Set the AppSail startup command to `sh -c 'python3 run.py'`.
4. Confirm `/health` and `/ready` before routing traffic.

Do not run these steps from an automated agent session.

## Frontend: static host

1. Set `VITE_API_URL` to the final HTTPS backend origin before building.
2. Run `pnpm install --frozen-lockfile` and `pnpm build` in `frontend`.
3. Publish `frontend/dist` to the static host with SPA fallback to `index.html`.
4. Set the backend `FRONTEND_ORIGIN` to the exact static origin.

## Pre-deploy checklist

- [ ] Rotate any keys that were ever pasted into chat or shell history.
- [ ] Set provider keys through the host secret manager; never commit `.env`.
- [ ] Set exact `FRONTEND_ORIGIN` and frontend `VITE_API_URL`.
- [ ] Review all `TODO-VERIFY` agronomy data with an agronomist.
- [ ] Run `python -m pytest -q`, `python -m ruff check app tests`, and `pnpm build`.
- [ ] Run live tests only with a small `LIVE_TEST_BUDGET`.
- [ ] Smoke test `/health`, `/ready`, `/crops`, and one recommendation.
- [ ] Confirm HTTPS termination, HSTS at the host, CSP, CORS, rate limits, and upload limits.
- [ ] Confirm SQLite persistence/backup strategy; do not use ephemeral storage for production feedback.
