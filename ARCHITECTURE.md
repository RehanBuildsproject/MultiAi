# MultiAi Architecture

## Product shape
A client-only React 18 + Vite single-page workspace. No application server, account, or remote data store is used. Provider calls run from the browser with user-owned keys; users should use this only on trusted devices and endpoints that allow browser CORS.

## Design direction
- **Design movement:** Restrained developer-tool minimalism with a ChatGPT-like three-zone workspace.
- **Core principles:** Clear agent ownership; dense but legible controls; conversational focus; visible budget accountability.
- **Color philosophy:** Strictly limit interface colors to the requested deep-black background, two charcoal surfaces, blue accent, white text and muted gray text. Alpha variants of those colors may be used for overlays and borders.
- **Layout paradigm:** Persistent narrow roster/navigation rail beside a flexible conversation surface; bottom-docked composer and compact budget status bar.
- **Signature elements:** Small agent initials/monograms; blue active-state pills; expandable step-by-step agent trace.
- **Interaction philosophy:** Local-first, explicit active-agent selection, non-blocking setup, and pausable pipeline when a budget or rate limit is reached.
- **Animation:** Short opacity/translate transitions for dialogs and message arrival; restrained progress pulse; honor reduced-motion preferences.
- **Typography:** System UI sans-serif throughout; compact uppercase section labels, strong conversational heading hierarchy, monospace code and token details.
- **Brand essence:** A private control room for coordinating personal AI agents; precise, practical, transparent.
- **Brand voice:** Direct and calm. Examples: “Choose who joins this run.” “Your keys stay on this device.”
- **Wordmark & logo:** Compact four-node orbit around an M monogram, rendered as CSS shapes.
- **Signature brand color:** #2563EB.

## Runtime and data
- React/Vite client; `src/lib` owns crypto, IndexedDB, provider adapters, orchestration, intent and cost logic.
- Agent metadata, settings and encrypted key envelopes in LocalStorage. AES-GCM encryption uses an app-embedded passphrase and per-browser random salt. It is not a strong secret vault against source inspection, malicious same-origin scripts, or a compromised browser profile.
- Conversation records and chunked attachment blobs in IndexedDB via `idb`.
- There is no demo mode or simulated-response path. Provider calls require a configured agent API key.
- Providers: OpenAI, Gemini, DeepSeek, Anthropic and configurable OpenAI-compatible custom endpoint, with browser fetch and normalized rate-limit/error handling.
- Estimated input/output token accounting uses provider-reported usage when exposed; model cost rates are approximate and editable via a configurable INR/USD conversion rate.
- File upload stores chunks locally (4 MiB chunks; maximum ten selected files). The actual usable storage limit is browser/device quota, not a guaranteed 100 GB. Text files can contribute a bounded text excerpt to the prompt.

## Project structure
`src/App.jsx` orchestrates workspace state. `src/components/` provides focused UI units. `src/lib/` implements local persistence, encryption, provider requests, budget checks, uploads, and pipelines. `src/utils/` contains pure formatting and parsing. `src/styles.css` holds the palette-bound styles. `tests/` contains automated tests for intent detection and budget calculations.

## Packaging
`npm run build` produces the static deployable `dist/` directory. The final source ZIP includes source/config/docs and lockfile, while excluding `node_modules`, `.git`, build output, secrets, and machine-specific files.