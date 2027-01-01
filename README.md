# MultiAi — Many AIs. One Project. 💬🤖

**MultiAi is a free multi-AI workspace where people add their own API keys and make many AIs work together on a single project.**

> Add your own API keys (OpenAI, Gemini, DeepSeek, Claude & custom endpoints), give each AI a nickname, role and ₹ budget — then run them alone, as a team, or one-after-another like a real team working on your project.

🌐 **Live website:** https://RehanBuildsproject.github.io/MultiAi/ *(free hosting on GitHub Pages — setup below)*

📱 **Mobile-friendly:** works on phone, tablet and computer — no app install needed, opens right in the browser.

---

## What is this website about? (Simple explanation)

Imagine you want to get a small project done — like building a website.

- One AI will only **design** it
- Another AI will **write the code**
- A third AI will **check for mistakes**

You choose every AI yourself, give it a **nickname**, a **role (job)**, and a **budget (₹)**. Then you type one message, and all the AIs do their part and give you **one final answer**.

**The most important thing:** There is no ready-made AI inside this website. Every person adds **their own API key** (OpenAI / Gemini / DeepSeek / Claude), so every answer always comes from a **real AI** — no fake or demo answers.

---

## How does it work? (3 steps)

```
Step 1: Add your API key          -> Settings -> Add AI Agent
Step 2: Give each AI a name + job -> e.g. "designer", "coder", "writer"
Step 3: Type a message            -> all AIs work together on your project
```

### Example — Team mode

You write:

```
designer: Design a landing page for my shop
coder: Convert the designer's design into HTML/CSS
writer: Write Hindi + English text for that page
```

And all three AIs work **one after another** and give you one final result. No need to chat with them separately.

---

## ✨ Features

- 🤖 **Many AIs together** — OpenAI, Gemini, DeepSeek, Claude and any custom API
- 🏷️ **Nickname + Role** — you decide each AI's name and job
- 💰 **₹ Budget control** — spending limit for every AI; when a budget finishes, the app stops and asks (use another AI / increase budget / skip)
- 👥 **Team Mode / Single Mode** — all AIs together, or only the single cheapest AI
- 🔗 **Sequential pipeline** — line up AIs with `nickname: task`; every AI sees the previous AI's work
- 👋 **Smart casual routing** — short messages like "hi", "thanks", "kaise ho" go only to the cheapest AI, saving budget
- ⏹️ **Stop button** — stop a running AI in between
- 📎 **Attach files** — attach a photo/document; text files are added to the prompt
- ⬇️ **Download ZIP** — download the final answer + code blocks in one ZIP; Copy button included
- 💬 **Saved chat history** — old chats are available in the sidebar
- 📱 **Mobile-friendly** — sidebar closes automatically on small screens, buttons are big and touch-friendly
- 🔒 **Keys under your control** — keys are saved encrypted in the browser; with the proxy, keys stay hidden in the server (Cloudflare)

---

## 🚀 How to put this website live (only once — 10 minutes)

### Part 1 — GitHub Pages (free)

1. Create a new repository on [github.com](https://github.com) — name it `MultiAi`
2. Upload **all files** from this ZIP into the repository — no extra folder, files must go directly into the repo root
3. Repo → **Settings → Pages** → Source → select **GitHub Actions**
4. Also create the file `.github/workflows/deploy.yml` (full code is inside this ZIP as `deploy.yml` — GitHub's website cannot upload folders, so create it manually with **Add file → Create new file** and paste the code)
5. Repo → **Actions** tab → wait 2–3 minutes until the green **✓ tick** appears
6. Website is live at: **https://RehanBuildsproject.github.io/MultiAi/**

### Part 2 — Cloudflare Proxy (free, optional but recommended)

> This step is **optional**. The website works without it (every user adds their own key). Use it if you want your keys to stay hidden on the server instead of the browser.

1. [dash.cloudflare.com](https://dash.cloudflare.com) → free signup → **Workers & Pages → Create → Worker** → name it `multiai-proxy` → Deploy
2. **Edit code** → delete the old code → paste the full contents of `worker.js` → Deploy
3. Worker → **Settings → Variables and Secrets** → add secrets (only the ones you use):
   - `OPENAI_API_KEY` — from platform.openai.com
   - `GEMINI_API_KEY` — from aistudio.google.com
   - `DEEPSEEK_API_KEY` — from platform.deepseek.com
   - `ANTHROPIC_API_KEY` — from console.anthropic.com
4. Copy your worker URL — it looks like: `https://multiai-proxy.<your-subdomain>.workers.dev`
5. Open the website → **Settings → General & Budgets** → paste that URL in **Proxy URL**
6. Now, while adding an agent, **leave the API Key field empty** — the proxy server key will be used automatically ✅

**Extra safety (if you share your website link with others):** Add a secret named `APP_SECRET` (any strong password) in Cloudflare, and add `?secret=<that-same-password>` to the Proxy URL in the website settings. Without the password, nobody can spend your credits.

---

## 📱 Does it work on mobile?

**Yes, absolutely.** ✅

- No app download needed — just open the link in your phone browser (Chrome/Safari)
- On small screens the sidebar closes automatically, and buttons are big and touch-friendly
- The Settings page scrolls smoothly on mobile, and everything works with touch
- Chats and settings are saved in your phone browser

*Small note:* Typing on a phone keyboard is normal. For big work (long code) a computer is more comfortable, but small projects work easily on mobile.

---

## How to use it daily?

1. **Settings → Add AI Agent** — choose a provider, enter the model ID, give a nickname + role, set the ₹ budget
2. **Add your API key** (leave it empty if you have set up the proxy)
3. Use the **pills** above the chat box to decide which AIs are ON
4. Choose **Team / Single** mode with the toggle
5. Type your message and press **Send** — you can stop in between with the Stop button
6. If you like the answer, press **Copy** or **Download ZIP**

### Supported providers & model IDs (examples)

| Provider | Example model ID |
|---|---|
| OpenAI | `gpt-4o-mini`, `gpt-4o`, `gpt-4.1` |
| Gemini | `gemini-2.0-flash`, `gemini-1.5-flash` |
| DeepSeek | `deepseek-chat`, `deepseek-reasoner` |
| Claude | `claude-3-5-sonnet-20241022` |
| Custom | Any OpenAI-compatible HTTPS endpoint |

> ⚠️ Always enter the exact model ID from your own account — a wrong ID will give a provider error.

---

## ❓ Frequently Asked Questions (FAQ)

**Q: Where do I get an API key?**
Every provider gives a key from its own website (links are in Part 2 above). Think of the key as your personal password for the AI — never share it with anyone, and never send it in a screenshot.

**Q: Is it completely free?**
The website and the proxy (GitHub Pages + Cloudflare) are **completely free**. But AI providers charge for the tokens you use — that is why ₹ budgets are given, so spending stays under your control. Some providers also have a free tier.

**Q: Are there demo/fake answers?**
No. There is no demo mode at all. If no key is added, you will see a clear error — answers always come from a real API.

**Q: Is my key safe?**
Keys are saved encrypted in the browser. And if you set up the proxy, keys stay in Cloudflare secrets and never appear in the browser at all. Still, never share your key in a screenshot.

**Q: Does it work on mobile?**
Yes — phone, tablet and computer. See the "Does it work on mobile?" section above.

---

## 💻 For developers (run locally)

Node.js 18.18+ is required:

```bash
npm install
npm run dev
```

Then open the local URL printed by Vite. Tests and lint:

```bash
npm test
npm run lint
npm run build
```

---

## 🔒 Privacy

- No login, no database, no tracking
- Chats and files are saved in your browser
- Messages go only to the AI provider you selected (through your proxy, if you set one up)

## 📄 License

MIT — see [LICENSE](LICENSE). Free to use, copy, modify and share.
