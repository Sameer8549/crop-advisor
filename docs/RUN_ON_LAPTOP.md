# Local verification commands and external prerequisites

Dependency installs and audits have now executed here; the older network blocker is obsolete. Commands below remain reproducible instructions, not evidence that they passed. A blocked item is not done.

## Current Firefox graphics blocker

The installed Firefox crashes even on a blank page before app navigation, with
`RenderCompositorSWGL failed mapping default framebuffer, no dt`. A D3D11 software-rendering preference workaround also failed. Run on a Windows desktop with working graphics:

```powershell
Set-Location 'C:\Projects\crop-advisor'
pnpm --dir frontend exec playwright test --project=firefox --workers=1
```

For the complete unfiltered verification, remove any diagnostic filter first:

```powershell
Remove-Item Env:PLAYWRIGHT_DIAGNOSTIC_GREP -ErrorAction SilentlyContinue
powershell -ExecutionPolicy Bypass -File .\scripts\verify_windows.ps1
```

The complete mobile matrix is still Codex-owned acceptance work. A limited
regression run cannot certify it. Positive soil extraction separately needs a
completed card with reviewed expected values; blank NCERT cells are insufficient.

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
