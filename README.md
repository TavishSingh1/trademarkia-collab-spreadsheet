# Trademarkia Collaborative Spreadsheet

Lightweight, real-time collaborative spreadsheet built with:

- Next.js 14 (App Router)
- TypeScript (strict mode)
- Tailwind CSS
- Firebase Auth + Firestore

## Features Implemented

- Document dashboard (`/`)
  - List docs with title, last modified, author
  - Create new document
- Editor (`/docs/[id]`)
  - Scrollable grid (26 columns x 120 rows)
  - Row numbering + column lettering
  - Editable cells with optimistic local updates
  - Real-time sync across sessions via Firestore listeners
  - Write-state indicator: `Saving...` vs `Synced`
- Formula support
  - `=SUM(A1,B2,C3)`
  - Basic arithmetic with references (example: `=A1+B2*3`)
  - Simple cycle guard (prevents runaway recursion)
- Presence
  - Active users shown with persistent color + name
  - Presence heartbeat + cleanup on page exit
- Identity
  - First-time users choose display name
  - Optional Google sign-in when Firebase Auth is configured
  - Session identity stored in `localStorage`

## Parser Scope (Design Choice)

The formula parser intentionally supports:

- `SUM` over comma-separated refs
- Arithmetic operators `+ - * /` and parentheses
- Single-cell refs (`A1` to `Z999`)

It intentionally does **not** implement full spreadsheet grammar (ranges, named functions, relative refs, or type coercion matrix). This keeps complexity low while meeting assignment requirements and demonstrating clear tradeoffs.

## Data Model

Firestore structure:

- `docs/{docId}`
  - `title`, `author`, `createdAt`, `updatedAt`
- `docs/{docId}/cells/{cellKey}`
  - `raw`, `updatedAt`, `updatedBy`
- `docs/{docId}/presence/{uid}`
  - `uid`, `name`, `color`, `activeAt`

Conflict behavior: Last write wins at per-cell document level.

## Local Setup

1. Install deps:

```bash
npm install
```

2. Copy env template and add Firebase values:

```bash
cp .env.example .env.local
```

3. Run dev server:

```bash
npm run dev
```

4. Validate:

```bash
npm run typecheck
npm run lint
npm run build
```

## Firebase Setup

1. Create Firebase project.
2. Enable:
   - Authentication: Anonymous + Google provider
   - Cloud Firestore (production or test mode)
3. Add web app config to `.env.local`.
4. Apply rules from [`firestore.rules`](./firestore.rules).

## Deployment (Vercel)

1. Push repository to GitHub.
2. Import project in Vercel.
3. Configure environment variables from `.env.example`.
4. Deploy.

## Demo Video Script (2-3 mins)

1. Open same doc in two tabs.
2. Edit cells in tab A; show instant sync in tab B.
3. Enter formula (e.g., `=A1+B1*2`) and show evaluated result.
4. Show active users in both tabs.
5. Brief walkthrough:
   - `src/components/SpreadsheetEditor.tsx`
   - `src/lib/formula.ts`
   - `src/hooks/useIdentity.ts`

## Notes for Submission

The assignment asks for:

- Private GitHub repository link
- Live deployment URL
- Access granted to `recruitments@trademarkia.com`
- Form submission: <https://forms.gle/4RpHZpAi8rbG9QCE8>
