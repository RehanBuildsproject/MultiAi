# MultiAi Requirements

## Product
- Name: MultiAi. A zero-login multi-agent AI orchestration workspace for configuring providers, nicknames, roles, enabled agents, and per-agent or pooled INR budgets.
- Support OpenAI, Gemini, DeepSeek, Anthropic, and a configurable OpenAI-compatible endpoint. Agent settings include provider, model, nickname, role, color tag, key, budget, and budget mode.
- Sidebar roster, chat thread, settings modal, guide, first-visit four-step tour. Demo Mode and demo-team loading are intentionally removed.
- Single mode invokes the cheapest enabled agent. Team mode supports multi-agent sequential collaboration, explicit `@nickname`/provider mentions, and `Name: instruction` lines. Prior outputs are passed forward and one unified final answer is presented with expandable per-agent logs.
- Recognize casual greetings/thanks/acknowledgements and route them to only the cheapest enabled agent with the requested savings toast.
- Provide enabled-agent pills, mode switch, multi-file selection (up to ten), per-file progress, size display, chunked local persistence and prompt excerpts for supported text files.
- Report tokens and estimated USD-to-INR spend, per-agent and pooled limits, remaining budget, and an interactive pause flow for budget/rate-limit exhaustion: reassign, increase budget, wait, or skip.
- Export the final output and available code as a ZIP using JSZip.

## Privacy / persistence
- No login or app backend. Agent configuration and encrypted API keys use LocalStorage; conversation history and file chunks use IndexedDB. Web Crypto AES-GCM encrypts key values.
- No keys, histories, files, or agent configurations are sent to an application-owned server. Real prompts are sent directly to the selected third-party provider when the user submits them. No simulated responses are implemented.

## Visual and technical requirements
- React 18 + Vite, Tailwind CSS, Lucide React, JSZip and idb.
- Requested palette only: #09090B, #18181B, #27272A, #2563EB, #FFFFFF and #A1A1AA (surface and text categories as specified); alpha variants permitted for borders/overlays.
- Responsive sidebar + conversation UI with settings dialog.
- Runnable using `npm install && npm run dev`; include README and static deployment instructions.

## Implementation caveats surfaced in UI/README
- Browser CORS policy can prevent direct provider calls; no server-side relay is included by design.
- Provider API availability, browser restrictions, model pricing and context limits vary. Usage is an estimate unless the API returns usage. Model rate assumptions and the INR conversion rate are configurable.
- Browser storage quotas are device/browser-dependent; 100 GB cannot be guaranteed. Uploads are chunked, capped at ten files, report quota errors, and only bounded text excerpts are placed into AI prompts. General binary and very large attachments remain locally stored and are not transmitted as provider-native file uploads.
- AES-GCM storage protects LocalStorage values at rest, but a non-exportable key in local IndexedDB is available to same-origin app code; this is not equivalent to a passphrase vault against malware/XSS or profile compromise.
