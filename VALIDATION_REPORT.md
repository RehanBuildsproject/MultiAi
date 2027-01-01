# Validation report (v1.1.0 fix pass)

## Completed checks
- `npm ci` from the committed `package-lock.json` succeeds; versions are reproducible.
- `npm test` — 29 unit tests pass (budget, intent, providers with mocked fetch, crypto round-trip/tamper).
- `npm run lint` — clean (0 errors, 0 warnings).
- `npm run build` — succeeds; modals are code-split (Settings/Guide/Onboarding/BudgetExhausted are lazy chunks), vendor chunk separate, sourcemaps off, `404.html` SPA fallback generated.
- Built `dist/index.html` uses relative `./assets/...` paths by default, so it works at any static-host subpath; CI builds with `VITE_BASE=/<repo>/` for GitHub Pages project sites.
- Fresh-extract verification: the delivered ZIP was extracted to a clean directory and `npm ci && npm test && npm run build` re-run successfully.

## Checks not completed
- Live provider requests cannot be tested without the user's own valid API keys, provider billing/quota, and a browser environment that permits the provider's CORS policy.
- No automated cross-browser (Safari/Firefox/WebView) runtime test was performed; Web Crypto / IndexedDB behaviour should be smoke-tested on target devices.

This report deliberately does not claim a live API test.
