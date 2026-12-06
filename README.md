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
2. Create a backend virtual environment: `python -m venv backend/.venv`.
3. Activate it in PowerShell: `& .\backend\.venv\Scripts\Activate.ps1`.
4. Install backend development tools: `python -m pip install -r backend/requirements-dev.txt`.
5. From `frontend/`, install dependencies with `pnpm install`.
6. Start the backend with `python backend/run.py` and the frontend with `pnpm dev`.
7. Build the frontend with `pnpm build`.

Use the virtual environment for all backend commands. The verification script warns if Python packages resolve from the user site-packages instead of `backend/.venv`.

## Windows verification

From the repository root, run `powershell -ExecutionPolicy Bypass -File .\scripts\setup_windows.ps1`, then `powershell -ExecutionPolicy Bypass -File .\scripts\verify_windows.ps1`. The first command is safe to re-run and installs the backend environment, frontend lockfile dependencies, and Playwright browsers. The second runs the full collector and writes `docs/TEST_RESULTS.md`. See `docs/USER_ACTIONS.md` for keys and the genuine soil-card fixture.

The backend and ML services will be documented here as they are added. Deployment is intentionally out of scope until explicitly requested.
