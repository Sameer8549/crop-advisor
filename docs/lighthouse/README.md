# Real mobile Lighthouse flow

From `frontend`, with a built preview and real backend already running:

```powershell
$env:PREVIEW_URL = 'http://127.0.0.1:4173/'
$env:LIVE_API_BASE_URL = 'http://127.0.0.1:8000'
node scripts/lighthouse-flows.mjs
```

`LIVE_API_BASE_URL` configures the caller's Vite preview proxy; the audit uses the application's normal same-origin `/recommend` request. Set `CHROME_PATH` to an existing browser executable when needed. Otherwise the script finds Chrome or the installed Playwright Chromium bundle. It uses Lighthouse's installed `puppeteer-core`; no packages are added.

The browser follows English language selection, manual location selection, home, all four questions, review, and real backend results. It reloads and repeats normal onboarding to open settings, because results has no home control. It never sets React state or seeds storage. Provider routes and external HTTP(S) requests are blocked. It does not use microphone, geolocation, or image extraction.

Navigation and interaction timespans use Lighthouse mobile emulation and live DevTools Slow 4G/CPU throttling. Snapshots audit the actual current DOM; Lighthouse snapshots have no CPU/network measurement. Startup navigation is labeled separately from home. Navigation supplies performance scores; timespans and snapshots do not supply overall performance scores. Unavailable category scores remain null/absent, never copied from startup.

Outputs are `flow.json`, `step-NN.json`, and `summary.json` in this directory. Read `summary.json` first: incomplete attempts can retain JSON files from an earlier run. Completed steps are preserved on a later failure. Each actual numeric category score is checked against 0.90. Missing required screen accessibility scores, missing navigation performance, runtime errors, backend errors, and failed install checks produce exit code 1. The threshold is fixed and cannot be disabled by an environment variable.

PWA checks use Chromium installability diagnostics plus manifest name, start URL, app display mode, decodable 192/512 icons, secure context, active service worker and controller. Modern Lighthouse has no PWA category; these checks are reported separately and do not claim an install prompt was manually accepted.

Inspect failed audits in each step's `audits` field for contrast selectors and performance diagnostics. No application CSS, collector, proxy, backend, package manifest, progress file, commit or deployment is changed by this implementation task.

Planning policy: compact planning, dependency context, impact verification, no delegation; scope is the new script and these Lighthouse artifacts. The installed Gravitas skill references a policy schema that is absent from its skill directory, so schema validation is unavailable.
