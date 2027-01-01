# MultiAi — Many AIs. One Project. 💬🤖

**MultiAi ek free multi-AI workspace hai jahan log apni khud ki API keys daalte hain aur kai saare AIs ko ek saath lagakar ek hi project karwate hain.**

> Add your own API keys (OpenAI, Gemini, DeepSeek, Claude & custom endpoints), give each AI a nickname, role and ₹ budget — then run them alone, as a team, or one-after-another like a real team working on your project.

🌐 **Live website:** `https://<your-username>.github.io/<repo-name>/` *(GitHub Pages par free host hoti hai — setup neeche hai)*

📱 **Mobile-friendly:** phone, tablet aur computer — teeno par chalti hai. Koi app install nahi karna, browser me hi khulti hai.

---

## Ye website hai kis cheez ki? (Samjho asaan bhasha me)

Socho tumhe ek chhota project karwana hai — jaise ek website banana.

- Ek AI sirf **design** karega
- Dusra AI **code** likhega
- Teesra AI **galtiyan check** karega

Har AI ko tum khud select karte ho, use ek **naam (nickname)** dete ho, ek **kaam (role)** dete ho, aur ek **budget (₹)** dete ho. Phir tum ek message likhte ho, aur saare AI apna-apna hissa karke **ek final jawab** de dete hain.

**Sabse important baat:** Is website me koi ready-made AI nahi hai. Har insaan **apni khud ki API key** daalta hai (OpenAI / Gemini / DeepSeek / Claude ki), isliye jawab hamesha **real AI** se aata hai — koi nakli/demo jawab nahi banta.

---

## Kaise kaam karta hai? (3 steps)

```
Step 1: Apni API key add karo     → Settings → Add AI Agent
Step 2: Har AI ko naam + kaam do  → jaise "designer", "coder", "writer"
Step 3: Message likho            → saare AI milkar project kar dete hain
```

### Example — Team mode

Tum likhte ho:

```
designer: Meri shop ke liye ek landing page design karo
coder: Designer ke design ko HTML/CSS me badlo
writer: Us page ke liye Hindi + English text likho
```

Aur teeno AI **ek ke baad ek** kaam karke ek hi final result denge. Tumhe alag-alag chat karne ki tension nahi.

---

## ✨ Features

- 🤖 **Kai AI ek saath** — OpenAI, Gemini, DeepSeek, Claude aur koi bhi custom API
- 🏷️ **Nickname + Role** — har AI ka naam aur kaam tum decide karte ho
- 💰 **₹ Budget control** — har AI par kharcha limit; budget khatam ho to app ruk kar poochta hai (dusra AI lo / budget badhao / skip karo)
- 👥 **Team Mode / Single Mode** — saare AI ek saath, ya sirf ek sabse sasta AI
- 🔗 **Sequential pipeline** — `naam: kaam` likhkar AI ko line me lagao; har AI pichle AI ka kaam dekhta hai
- 👋 **Smart casual routing** — "hi", "thanks", "kaise ho" jaise chhote message sirf sabse saste AI ko jaate hain, budget bachta hai
- ⏹️ **Stop button** — chal raha AI beech me rok sakte ho
- 📎 **File attach karo** — photo/document lagao, text file ka hissa prompt me jud jata hai
- ⬇️ **Download ZIP** — final jawab + code blocks ek ZIP me download karo, Copy button bhi hai
- 💬 **Chat history save** — purani chats sidebar me milti hain
- 📱 **Mobile par bhi perfect** — chhoti screen par sidebar band ho jata hai, buttons bade aur touch-friendly hain
- 🔒 **Keys tumhare control me** — keys browser me encrypted save hoti hain; proxy lagao to keys server (Cloudflare) me chhup jati hain

---

## 🚀 Website ko live kaise karein? (Sirf ek baar — 10 minute)

### Part 1 — GitHub Pages par daalo (free)

1. [github.com](https://github.com) par new repository banao — naam rakho `multiai`
2. Is ZIP ki **saari files** (jo dikhe, sab) repository me upload karo — koi extra folder mat banao, files seedha repo root me jani chahiye
3. Repo → **Settings → Pages** → Source me **GitHub Actions** select karo
4. Repo → **Actions** tab me 2–3 minute wait karo, jab tak hara **✓ tick** na aaye
5. Website live hai: `https://<tumhara-username>.github.io/multiai/`

### Part 2 — Cloudflare Proxy lagao (free, keys safe rakhne ke liye)

> Ye step **optional** hai. Bina iske bhi website chalegi (har user apni key khud daalega). Lekin agar tum chahte ho ki tumhari keys browser me na dikhen, to ye lagao.

1. [dash.cloudflare.com](https://dash.cloudflare.com) → free signup → **Workers & Pages → Create → Worker** → naam `multiai-proxy` → Deploy
2. **Edit code** → purana code hata kar [`worker.js`](worker.js) ka saara content paste karo → Deploy
3. Worker → **Settings → Variables and Secrets** → Secret add karo (sirf jo use karte ho):
   - `OPENAI_API_KEY` — platform.openai.com se
   - `GEMINI_API_KEY` — aistudio.google.com se
   - `DEEPSEEK_API_KEY` — platform.deepseek.com se
   - `ANTHROPIC_API_KEY` — console.anthropic.com se
4. Worker URL copy karo — jaisa dikhega: `https://multiai-proxy.<tumhara-subdomain>.workers.dev`
5. Website kholo → **Settings → General & Budgets** → **Proxy URL** me wo URL paste karo
6. Ab agent add karte waqt **API Key wala khana khaali chhod do** — proxy server ki key auto-use hogi ✅

**Extra safety (agar link kisi aur ko bhi dena hai):** Cloudflare me ek secret `APP_SECRET` (koi bhi strong password) add karo, aur Proxy URL me `?secret=<wahi-password>` jod do. Bina password ke koi tumhare credits nahi uda payega.

---

## 📱 Kya ye mobile par chalega?

**Haan, bilkul chalega.** ✅

- Koi app download nahi karna — phone ke browser (Chrome/Safari) me link kholo, bas
- Chhoti screen par sidebar auto-band ho jata hai, message box aur buttons bade hain
- Settings page mobile par scroll ho jata hai, saari cheezein touch se kaam karti hain
- Chat aur settings tumhare phone ke browser me save rehte hain

*Chhoti si note:* Mobile par typing ke liye chhoti si keyboard aati hai — ye normal hai. Bade kaam (lambe code) ke liye computer zyada comfortable rahega, lekin chhote project mobile par aaram se ho jayenge.

---

## Roz kaise use karein?

1. **Settings → Add AI Agent** — provider chuno, model ID likho, nickname + role do, budget ₹ set karo
2. **API key** daalo (ya proxy laga hai to khaali chhodo)
3. Chat box ke upar **pills** se decide karo kaun sa AI on hai
4. **Team / Single** toggle se mode chuno
5. Message likho aur **Send** dabao — Stop button se beech me rok bhi sakte ho
6. Jawab pasand aaye to **Copy** ya **Download ZIP** kar lo

### Supported providers & model IDs (examples)

| Provider | Model ID example |
|---|---|
| OpenAI | `gpt-4o-mini`, `gpt-4o`, `gpt-4.1` |
| Gemini | `gemini-2.0-flash`, `gemini-1.5-flash` |
| DeepSeek | `deepseek-chat`, `deepseek-reasoner` |
| Claude | `claude-3-5-sonnet-20241022` |
| Custom | koi bhi OpenAI-compatible HTTPS endpoint |

> ⚠️ Model ID hamesha apne account ki exact ID likhna — galat ID par provider error dega.

---

## ❓ Aksar poochhe jaane wale sawal (FAQ)

**Q: API key kahan se milegi?**
Har provider ki website se free/paid key banti hai (upar table me links diye hain). Key matlab tumhara personal password AI ke liye — isko kisi ko mat bhejo.

**Q: Kya ye bilkul free hai?**
Website aur proxy (GitHub Pages + Cloudflare) **bilkul free** hain. Lekin AI providers apne tokens ke paise lete hain — isliye ₹ budget lagaya gaya hai taaki kharcha control me rahe. Kuch providers ka free tier bhi hota hai.

**Q: Kya demo/nakli jawab aate hain?**
Nahi. Demo mode hai hi nahi. Key nahi daali to saaf error aayega — jawab hamesha real API se aata hai.

**Q: Meri key safe hai?**
Keys browser me encrypted save hoti hain. Aur proxy lagane se keys Cloudflare ke secrets me chhup jati hain — browser me dikhti hi nahi. Phir bhi: apni key screenshot me kisi ko mat bhejo.

**Q: Mobile par chalega?**
Haan — phone, tablet, computer sab par. Upar "Mobile" wala section dekho.

---

## 💻 Local par chalana (developers ke liye)

Node.js 18.18+ chahiye:

```bash
npm install
npm run dev
```

Phir terminal me dikha local URL kholo. Tests aur lint:

```bash
npm test
npm run lint
npm run build
```

---

## 🔒 Privacy

- Koi login nahi, koi database nahi, koi tracking nahi
- Chats aur files tumhare browser me save hoti hain
- Messages sirf usi AI provider ko jaate hain jise tumne select kiya hai (proxy ke through, agar lagaya hai)

## 📄 License

MIT — see [LICENSE](LICENSE). Free to use, copy, modify aur share karne ke liye.
