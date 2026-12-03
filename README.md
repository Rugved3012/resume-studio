# Resume Studio

A full-stack "Build Your Resume" studio: split-screen editor with a live, paginated A4/Letter canvas, five templates, a theme customizer, an AI co-pilot (ATS scanner, job-description matcher, bullet rewriter, cover letters), and vector-PDF / DOCX / JSON export.

## Quick start

Requirements: Node.js 20.12 or later.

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
