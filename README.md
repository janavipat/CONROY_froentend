# CONROY — Storefront and Admin (Next.js)

The customer storefront and the admin panel for **https://www.conroy.global**.
All data and business rules (catalogue, prices, offers, orders, payments,
shipping, WhatsApp, customer auth) live in the separate backend API
(`janavipat/CONROY_backend`, deployed at `conroy-backend.vercel.app`). This
repository only renders and calls that API.

| Concern | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router). **APIs differ from older Next.js — read `node_modules/next/dist/docs/` before changing framework code** (see `AGENTS.md`). |
| Language | TypeScript (strict, zero `any`) |
| Styling | Tailwind CSS v4 (`@theme` tokens in `src/app/globals.css`) |
| Motion | framer-motion |
| Forms | react-hook-form |
| HTTP | axios (`src/services/api.ts`) |
| Hosting | Vercel project `conroy-froentend` — `main` deploys to production, every other branch gets a Preview |

## Commands

```bash
npm install
npm run dev         # http://localhost:3000
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm test            # node:test unit tests (src/**/*.test.mjs)
npm run build       # production build
```

On Windows with a symlinked `node_modules`, use `npx next build --webpack`
(Turbopack refuses symlinked dependency folders).

## Environment variables

Names only — values are set in Vercel (and in the committed `.env.local`,
which holds **public** values only; see "Known technical debt").

| Name | Used by | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | `src/services/api.ts`, `src/lib/api.ts`, `src/services/settings.ts`, `src/proxy.ts` | Backend base URL, e.g. `https://conroy-backend.vercel.app/api`. Falls back to `/api`. |
| `NEXT_PUBLIC_SITE_URL` | not read by code | `src/lib/site.ts` holds the canonical URL. |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | not read by code | Legacy; the frontend never talks to Supabase directly. |

No secret belongs in this repository: anything `NEXT_PUBLIC_*` is shipped to
every browser.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — folder structure, data flow,
  conventions, analytics events, storage keys, what must not change casually,
  known technical debt.
- [CHANGELOG.md](CHANGELOG.md)

## Deployment

1. Work on a branch; push it — Vercel builds a Preview (Vercel sign-in required).
2. Verify the Preview.
3. Merge or push to `main` only with approval — that is the production deploy.
4. Roll back by reverting the commit on `main` (never force-push).
