# Commands blocked by this environment

This file is only for commands that could not be executed here. A blocked item is not considered done.

## Recommended order

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup_windows.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\verify_windows.ps1
Get-Content .\docs\TEST_RESULTS.md
```

## Backend development tools

From PowerShell at the repository root:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r backend\requirements-dev.txt
Push-Location backend
python -m ruff check app tests
python -m ruff format --check app tests
Pop-Location
```

## Dependency audits

```powershell
Push-Location frontend
pnpm install --lockfile-only
pnpm audit --audit-level high
Pop-Location
python -m pip_audit -r backend\requirements.txt
```

## Playwright browser installation and matrix

```powershell
Push-Location frontend
pnpm exec playwright install chromium webkit firefox
pnpm test:e2e -- --project=chromium
pnpm test:e2e -- --project=webkit
pnpm test:e2e -- --project=firefox
Pop-Location
```

Current blocker observed here: `pnpm install --frozen-lockfile` could not download packages because `registry.npmjs.org` returned `ENOTFOUND`, and `%LOCALAPPDATA%\ms-playwright` has no browser binaries. The earlier 48-test run therefore failed before assertions because the browser/dependency launch path was unavailable. Re-run the install and browser commands above on a networked laptop before judging UI behavior.

## Lighthouse

```powershell
Push-Location frontend
pnpm add -D lighthouse
pnpm build
pnpm preview --host 127.0.0.1 --port 4173
```

In another PowerShell window:

```powershell
New-Item -ItemType Directory -Force docs\lighthouse | Out-Null
pnpm --dir frontend exec lighthouse http://127.0.0.1:4173/ --preset=perf --form-factor=mobile --throttling-method=simulate --output=json --output-path=docs/lighthouse/home.json
```

The network/package manager/browser availability issue that caused any skipped command must be recorded beside the command in the final report.
