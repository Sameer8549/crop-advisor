$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $repoRoot

if ($repoRoot.Length -gt 150) { Write-Warning "Repository path is longer than 150 characters." }
if ($repoRoot -match '\\OneDrive(\\|$)') { Write-Warning "Repository is inside OneDrive; sync can interfere with node_modules and browser caches." }

node --version
if (-not (Get-Command corepack -ErrorAction SilentlyContinue)) { throw 'Node/Corepack is missing. Install Node.js LTS first.' }
corepack enable
if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) { throw 'pnpm is missing after corepack enable. Run: npm i -g pnpm' }
pnpm --version

$venv = Join-Path $repoRoot 'backend\.venv'
if (-not (Test-Path (Join-Path $venv 'Scripts\python.exe'))) { python -m venv $venv }
$python = Join-Path $venv 'Scripts\python.exe'
& $python -m pip install --upgrade pip
& $python -m pip install -r (Join-Path $repoRoot 'backend\requirements-dev.txt')

Push-Location (Join-Path $repoRoot 'frontend')
pnpm install --frozen-lockfile
pnpm exec playwright install chromium webkit firefox
Pop-Location

$envFile = Join-Path $repoRoot 'backend\.env'
foreach ($name in @('SARVAM_API_KEY','GNANI_API_KEY','GEMINI_API_KEY','DATA_GOV_IN_API_KEY')) {
  $present = (Test-Path $envFile) -and (Select-String -Path $envFile -Pattern "^$name=.+" -Quiet)
  Write-Output "$name=$(if ($present) { 'set' } else { 'missing' })"
}
Write-Output 'Setup complete. Run scripts/verify_windows.ps1 next.'
