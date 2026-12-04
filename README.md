<h1 align="center">Resume Studio</h1>

> **© 2026 Rugved Korhale & Nikita Kaner. All rights reserved.** Source is shared for viewing only; please don't copy or reuse it without permission. Use the live demo freely. See [LICENSE](LICENSE).


<p align="center">
  <b>Build a resume that gets past the ATS, with a live preview and an AI co-pilot.</b><br/>
  Split-screen editor · five templates · ATS scoring · job-description matching · vector PDF and DOCX export
</p>

<p align="center">
  <a href="https://resume-studio-flame.vercel.app"><img src="https://img.shields.io/badge/Live_demo-resume--studio-5b5bd6?style=for-the-badge&logo=vercel&logoColor=white" alt="Live demo" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Node.js-22.13+-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 22.13+" />
  <img src="https://img.shields.io/badge/Claude_API-optional-D97757?style=flat-square&logo=anthropic&logoColor=white" alt="Claude API" />
</p>

<p align="center">
  <a href="https://resume-studio-flame.vercel.app"><img src="docs/screenshot.png" alt="Resume Studio editor with a live, paginated resume preview" width="100%" /></a>
</p>

## Highlights

- **What you see is what prints.** The preview, dashboard thumbnails and PDF all share one pagination engine, so the canvas matches the exported file page for page.
- **AI co-pilot that works offline.** ATS scoring, keyword matching against a job description, bullet rewriting and cover letters run on a built-in heuristic engine. Add a Claude API key for deeper analysis.
- **Five templates** with a design panel for fonts, accent color (with a WCAG contrast check), spacing and paper size, plus one-click "Fit to 1 page".
- **Export** to vector PDF with selectable text, ATS-friendly DOCX, or JSON.
- **Your data stays local.** Resumes live in the browser, with snapshots and 150 steps of undo.

## Quick start

Requirements: Node.js 22.13 or later (the API server uses the built-in `node:sqlite` module).

```powershell
npm install
npm run dev
```

- Web app: http://localhost:5173
- API server: http://localhost:8787 (Vite proxies `/api` to it)

### Enabling the LLM

Every AI feature works offline using the built-in heuristic engine. To add Claude-powered analysis, copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY`. You can also use `ANTHROPIC_AUTH_TOKEN` or an `ant auth login` profile. The default model is `claude-opus-5-5`; override it with `ANTHROPIC_MODEL`.

The Co-Pilot tab shows whether the LLM is connected. You can switch it off there with the **Use AI** toggle. If a remote call fails, the app falls back to the heuristic engine and tells you so.

### Accounts and Pro subscription (Razorpay)

Payments are **off by default**: with no Razorpay keys, every feature is free and there is no sign-in. Accounts and the paywall switch on once `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_PLAN_ID` are set in `.env`.

| | Free | Pro (monthly) |
|---|---|---|
| Editor, 3 templates, PDF and JSON export, offline AI engine | ✓ | ✓ |
| Creative Editorial and Academic CV templates (export) | | ✓ |
| DOCX export | | ✓ |
| Claude-powered Co-Pilot (`/api/ai/*`) | | ✓ |

To set it up:

1. Create a Razorpay account and switch the dashboard to **Test mode**.
2. Go to **Account & Settings → API Keys**, generate a key pair, and put both values in `.env` as `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
3. Go to **Subscriptions → Plans**, create a monthly plan, and copy its `plan_...` id into `RAZORPAY_PLAN_ID`.
4. Once the app is deployed, go to **Account & Settings → Webhooks** and add `https://<your-domain>/api/billing/webhook`. Select the `subscription.*` events, choose a secret, and set it as `RAZORPAY_WEBHOOK_SECRET`. Webhooks keep renewals, failed payments and cancellations in sync.
5. Test with Razorpay's test cards. To go live, finish KYC, then repeat steps 2–4 in Live mode.

How it works:

- **Accounts:** email and password; scrypt hashing. Sessions use an HttpOnly cookie, and only a hash of the token is stored.
- **Storage:** a SQLite database built into Node (`node:sqlite`) at `DATABASE_PATH` (default `data/resume-studio.db`).
- **Checkout:** Razorpay Checkout opens with a subscription. The server checks the payment signature, then re-reads the subscription from Razorpay before granting Pro. Webhooks are HMAC-verified and de-duplicated.
- **Cancelling:** takes effect at the end of the paid cycle; the user keeps Pro until then.
- **Enforcement:** Claude AI routes are enforced on the server. Premium templates and DOCX export are client-side gates, which a technical user could bypass. Resumes stay in the browser's localStorage either way.

Note that the Claude Pro feature only does anything when `ANTHROPIC_API_KEY` is set on the server.

## Deploying

The paywall needs the Node API server and a persistent disk, so a static-only host isn't enough. Use a Node host such as Render, Railway or Fly.io:

- Build: `npm install && npm run build`.
- Serve `dist/` and run `npm run start:api` behind the same domain. `/api` must be same-origin, because cookies are same-site.
- Mount a persistent disk and point `DATABASE_PATH` at it.
- Set the `.env` variables in the host's dashboard. Never commit `.env`.
- Set `TRUST_PROXY=1` when the app runs behind the host's proxy, so rate limits see real client IPs.
- Razorpay requires Privacy Policy, Terms and Refund/Cancellation pages on the live site.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite + API server (watch mode) |
| `npm run build` | Type-check and build the web app into `dist/` |
| `npm run typecheck` | Type-check only |
| `npm run start:api` | API server without watch |

## Features

- **Studio:** accordion editor with drag-and-drop sections, items and bullets. Rich text (bold/italic/underline/lists/links) is sanitized with DOMPurify.
- **Canvas:** zoom from 50 to 150% (Ctrl + scroll), page-break markers and true multi-page layout. Click any block in the preview to jump to its editor.
- **Templates:** Executive Classic, Modern Tech, Minimalist Swiss, Creative Editorial (accent sidebar) and Academic CV (multi-page with running header).
- **Design panel:**
  - Heading and body fonts (Inter, Merriweather, Roboto, JetBrains Mono, Playfair Display).
  - Accent color with a WCAG contrast check and auto-fix.
  - Margins, line height, spacing, paper size and date format.
- **Fit to 1 page:** if content spills a few lines onto page 2, a banner offers a one-click fit. It tightens spacing, margins and font size in small steps.
- **Co-Pilot:**
  - ATS score from 0 to 100 with categorized issues.
  - JD matcher showing hard/soft skills, missing keywords and where to add them.
  - Bullet rewriter with four tones.
  - Cover letter generator.
- **Data:**
  - Multiple resumes per workspace, with duplicate and "Tailor for a job".
  - Snapshots, plus undo/redo through 150 history steps.
  - Import from Resume Studio JSON/backup, JSON Resume or LinkedIn-style payloads.
  - Everything is persisted to localStorage.
- **Export:**
  - **PDF:** the browser's print engine with an exact `@page` size and zero margins. This gives vector output with selectable text that matches the preview exactly. Choose "Save as PDF" in the dialog.
  - **DOCX:** single-column and ATS-friendly.
  - **JSON:** one resume or a full workspace backup.

## Shortcuts

| Keys | Action |
|---|---|
| Ctrl/⌘ Z | Undo |
| Ctrl/⌘ Shift Z (or Ctrl Y) | Redo |
| Ctrl/⌘ P | Export PDF |
| Ctrl/⌘ S | Save snapshot |
| Ctrl/⌘ K | Insert link (in rich text) |

## Architecture

```
server/            node:http API — /api/health, /api/auth/*, /api/billing/*, /api/ai/*
  db.ts            SQLite (node:sqlite): users, sessions, subscriptions, webhook events
  auth.ts          sign-up/login, scrypt hashing, cookie sessions, rate limiting
  billing.ts       Razorpay subscriptions, payment verification, webhooks, Pro entitlement
  llm.ts           Anthropic SDK client, structured JSON output, typed error mapping
  routes.ts        zod-validated handlers; LLM output re-validated and merged with heuristics
src/
  types/           Resume domain model
  store/           zustand stores (documents + zundo history, UI prefs)
  data/            factories, sample personas
  io/              migration + importers
  templates/       five templates → Blocks
  engine/          measurement + pagination (shared by canvas, thumbnails and PDF)
  services/
    analysis/      DOM-free heuristic engine (shared with the server)
    ai/            client facade: remote LLM with heuristic fallback
  export/          PDF (print), DOCX, JSON
  components/      editor, design, copilot, canvas, dashboard, studio shell, UI primitives
```

The preview, the dashboard thumbnails and the PDF all render through the same `ResumeDocument` engine. Templates emit small "blocks" (a heading, an entry header, a bullet), and those blocks are measured off-screen. The paginator then fills fixed-size pages while respecting keep-with-next chains. As a result, what you see on the canvas is what prints.
