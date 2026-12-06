# Crop Advisor

Crop Advisor is a crop-recommendation progressive web app for Indian farmers. It is being developed as an HKBK college mini project, with a focus on useful, explainable guidance and language accessibility.

## Architecture

- `frontend/` — the React/Vite PWA design-system implementation.
- `backend/` — reserved for the API and application services.
- `ml/` — reserved for recommendation and validation logic.
- `docs/` — project and domain documentation.

Provider credentials are read from environment variables only. Agronomy values must be sourced and labeled `TODO-VERIFY` until verified. Tests must use provider mocks; live checks are opt-in.

## Run locally

1. Copy `.env.example` to `.env` and fill only the keys needed for local work.
2. From `frontend/`, install dependencies with `pnpm install`.
3. Start the frontend with `pnpm dev`.
4. Build it with `pnpm build`.

The backend and ML services will be documented here as they are added. Deployment is intentionally out of scope until explicitly requested.
