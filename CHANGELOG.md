# Changelog

## Unreleased — `refactor/production-codebase-cleanup`

No customer-visible behaviour change intended.

- Removed proven-unused code: `EmailAuthForm`, password sign-in service
  functions and their commented-out wiring, unused exports (`pluralize`,
  `searchProducts`, `findCountryByIso`, `TESTIMONIALS`, `ProductVariant`),
  Next.js starter SVGs, and the unused `@supabase/supabase-js` dependency.
- Consolidated identical helpers: `formatDate` (8 copies) and
  `formatDateWithTime` (2) into `utils/format.ts`; admin `methodLabel`,
  `labelDay`, `blurOnWheel` into `components/admin/format.ts`;
  `CollectionsManager` uses the shared `slugify`; the API client reads the
  admin key through `lib/admin-auth`.
- Security: JSON-LD output escapes `<` (`serializeJsonLd`); baseline security
  headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`).
- Tooling: `npm run typecheck` and `npm test`; tests for the shared formatters.
- Docs: rewritten README, `docs/ARCHITECTURE.md`, this changelog.

## 8705935 — Shop the Look (production)

Runway carousel with the look's pieces, per-piece sizes and Complete the Look.
