# Frontend architecture

What the code actually does today (audited at production commit `8705935`,
refactor branch `refactor/production-codebase-cleanup`).

## Data flow

```
Browser ──► Next.js (Vercel)
             ├─ Server components / route segments
             │    services/catalog.ts  (server-only fetch, reused 60 s)
             │    services/settings.ts (server fetch)
             ├─ Client components
             │    services/*.ts ──► services/api.ts (axios) ──► Backend API
             │                         adds Authorization: Bearer <customer session>
             │                         adds x-admin-key on /admin* calls
             └─ src/proxy.ts (Next 16 "proxy", formerly middleware)
                  /products/:handle → real 404 when the API says it doesn't exist
```

The backend is the source of truth for prices, discounts, stock, orders and
payments. The frontend **never computes a charge**: checkout sends handles,
sizes and quantities, and the backend prices them.

## Folder structure

| Path | Holds |
| --- | --- |
| `src/app/` | Routes. Storefront pages, `admin/**` (21 routes), `api/contact` + `api/newsletter` (stubs — see debt), `sitemap.ts`, `robots.ts`, `manifest.ts`, `opengraph-image.tsx`, `providers.tsx`. |
| `src/components/ui/` | Basic primitives: Button, Modal, SafeImage, Skeleton, Toast, Icons… |
| `src/components/<area>/` | Feature components: `product/`, `layout/`, `auth/`, `account/`, `checkout/`, `admin/`, `analytics/`, `pwa/`, `chat/`, `offers/`, `search/`, `forms/`, `motion/`. |
| `src/components/admin/format.ts` | Admin-only display helpers (`methodLabel`, `labelDay`, `blurOnWheel`). |
| `src/sections/` | Homepage sections and `shop-the-look/`. |
| `src/layouts/` | `BrowseLayout`, `PageHeader`. |
| `src/services/` | One module per backend domain, all through `services/api.ts`. `catalog.ts` is `server-only`. |
| `src/lib/` | Contexts (`auth/auth-context`, `cart-context`, `wishlist-context`), `meta-pixel.ts`, `seo.ts`, `site.ts`, taxonomy/filters, `looks.ts`, `use-add-to-cart.ts`, `admin-auth.ts`, `products.ts` (static fallback catalogue). |
| `src/hooks/` | Reusable React hooks. |
| `src/types/index.ts` | Shared types (`@/types`). |
| `src/utils/` | `cn.ts` (class names), `format.ts` (`formatCurrency`, `formatDate`, `formatDateWithTime`, `slugify`). |
| `public/` | Icons, brand images, `sw.js` (service worker), `offline.html`. |
| `scripts/` | `build-campaign-images.mjs` (needs `sharp`, not a declared dependency). |

The structure was **not** reorganised into new top-level folders: imports are
acyclic (0 circular imports) and the current layout is consistent enough that
moving files would add risk without benefit.

## Conventions

- Components `PascalCase.tsx`; helpers `camelCase` in `kebab-case.ts` files.
- Shared formatting goes in `src/utils/format.ts`; do not add per-component
  date/currency formatters.
- Every backend call goes through `services/api.ts` (it attaches the session
  and admin headers). Do not create new axios instances.
- Adding to the cart goes through `lib/use-add-to-cart.ts` — it also fires the
  Meta Pixel `AddToCart` and the first-party `cart-add` event.
- Structured data: build with `jsonLd(...)` and serialise with
  `serializeJsonLd(...)` (`lib/seo.ts`), which escapes `<`.
- No `any`. Keep `eslint-disable` comments rare and explained.

## Analytics and tracking — preserve exactly

| Event | Where |
| --- | --- |
| Meta Pixel `PageView` | `components/analytics/MetaPixel.tsx` (storefront only, once per path+query) |
| `ViewContent` | `components/analytics/MetaViewContent.tsx` on product pages |
| `AddToCart` | `lib/use-add-to-cart.ts` |
| `InitiateCheckout` | `app/checkout/payment/page.tsx` |
| `Purchase` | `app/checkout/payment/page.tsx`, eventID `purchase-<orderId>`, de-duplicated via `conroy.metaPixel.purchases` |
| First-party | `POST /analytics/pageview`, `/track`, `/track/leave`, `/analytics/cart-add`, `/cart/sync` |

The Pixel fires only on `conroy.global` / `www.conroy.global` and never when
Global Privacy Control is set.

**Storage keys** (renaming one silently logs people out or empties carts):
`conroy.cart`, `conroy.auth`, `conroy.adminKey`, `conroy.pendingCart`,
`conroy.uid`, `conroy.sid`, `conroy.geoConsent`, `conroy.metaPixel.purchases`,
`conroy.offerSeen`, `conroy.installPrompt.dismissedAt`,
`conroy.iosInstallGuide.dismissedAt`, `conroy.admin.notifySound`; event
`conroy:session-expired`.

## Do not change casually

Checkout and payment (`app/checkout/**`, `services/{payments,orders,offers}.ts`),
the auth context, redirect guard and OTP flow, the axios interceptors, the cart
context and its storage shape, `lib/meta-pixel.ts` and analytics, `AdminGate`,
the catalogue mapping and fallback (`services/catalog.ts`, `lib/products.ts`),
`src/proxy.ts`, the image settings in `next.config.ts` (optimizer quota),
`public/sw.js`, `SafeImage`, and `SITE.url` in `lib/site.ts`.

## Security notes

- Admin pages are gated in the browser only (`AdminGate`); **the backend's
  `x-admin-key` check is the real protection**.
- The customer session token and the admin key are kept in `localStorage`.
- Baseline headers (`next.config.ts`): `X-Content-Type-Options`,
  `Referrer-Policy`, `X-Frame-Options`. No Content-Security-Policy yet.

## Known technical debt

| Item | Why it is not fixed yet |
| --- | --- |
| `.env.local` is committed (public values only) | Production builds may read `NEXT_PUBLIC_API_BASE_URL` from it; confirm it is set in Vercel before untracking. |
| `SITE.url` is `https://conroy.global` but Vercel redirects to `www` | Canonical/sitemap/OG URLs point at a redirecting host — SEO decision needed. |
| Draft products may show on the storefront (`services/catalog.ts` drops `status`) | Fixing it could hide products that are live today — business decision. |
| Header fetches the full `/products` list in the browser on every page | Needs a server-side or search-endpoint replacement, tested. |
| `app/checkout/payment/page.tsx` (1440 lines, client), `services/admin.ts` (1141), `components/admin/ProductForm.tsx` (1053) | Splitting payment/admin code needs characterization tests first. |
| Cart shows the price saved when the item was added; server re-prices at checkout | Charging is correct; display could be refreshed from the API. |
| `/api/contact` and `/api/newsletter` are stubs that store nothing | Wire to the backend or remove — product decision. |
| No Content-Security-Policy | Must be tested against Razorpay Checkout and the Pixel. |
| Tokens in `localStorage` | Moving to httpOnly cookies is a backend + frontend change. |
| `scripts/build-campaign-images.mjs` needs undeclared `sharp` | Dev-only script. |
