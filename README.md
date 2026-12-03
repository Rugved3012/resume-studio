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
server/            node:http API — /api/health, /api/ai/{rewrite,ats,jd-match,cover-letter}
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
