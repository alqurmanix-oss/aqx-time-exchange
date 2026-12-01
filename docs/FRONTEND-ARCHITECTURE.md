# AQX Time Exchange — Frontend Architecture

## Deployment boundary
- Frontend origin: https://time.alqurmanix.com
- Repository: alqurmanix-oss/aqx-time-exchange
- Data project: AQX-Engine (vuszqzgldbsscuxdfhdz).
- Existing engine: aqx-engine v88; unchanged by the new bridge work.
- New isolated API source: `supabase/functions/aqx-time-exchange-api/index.ts` (staged only, not deployed).
- The root index.html and CNAME are protected: do not edit, replace, rename, or delete them without separate explicit approval.
- Do not create duplicate time-exchange tables, ledgers, booking engines, or identity systems.

## API boundary

The development frontend uses the isolated API base:
`https://vuszqzgldbsscuxdfhdz.supabase.co/functions/v1/aqx-time-exchange-api`

- GET /catalog — public active categories and offers; omits provider/account UUIDs.
- POST /session/check — validates the opaque AQX Identity service session and registers its central UUID in the internal member registry.
- POST /member/dashboard — balance, bookings, offers, and ledger for the resolved member.
- POST /member/offers and POST /member/offers/{id}/status.
- POST /member/bookings and POST /member/bookings/{id}/action.
- POST /member/reviews and POST /member/disputes.

The public catalog is wired to `app/app.js` in the development branch. Member routes are staged but not connected to the browser UI. None of these new routes is deployed yet.

The existing aqx-engine v88 routes remain available as legacy backend routes and are not the new frontend authentication contract.

## Product invariants
- Time credits are independent of USD, AQX Wallet funds, and AQX Coin/points.
- One hour of service earns one hour of time credit; fractional durations are prorated.
- Time credits cannot be bought, sold, withdrawn, or converted to money.
- Basic membership remains free. Optional subscriptions may add tools, but cannot block core browse/publish/request/earn/spend functionality.
- Marketplace is global from launch. Never hard-code Egypt as every member's country.
- Preserve dispute freezes, ledger sign integrity, idempotency, schedule-conflict controls, and RLS.

## Identity integration — blocking requirement before production auth
The embedded legacy page currently contains direct Supabase email/password sign-in and sign-up. The new production frontend must use the established centralized AQX Identity security-check/session handoff, not a parallel auth flow.
The Edge API bridge is staged to accept the opaque service token in `x-aqx-service-session`, resolve the actor server-side, and never trust a browser-supplied user ID. The browser callback and token delivery from `secure-aqx.html` still require exact verification before wiring member routes.
Do not guess redirect URLs, storage keys, proof names, or session semantics. Do not modify AQX-Identity or its existing auth/session functions. Never expose service-role/secret keys in browser code.

## API and browser security
- Public catalog requests use only the project publishable key.
- Member calls use `x-aqx-service-session`; the server resolves the central user UUID.
- Member RPCs accept actor UUIDs only from the Edge Function and are granted only to service_role.
- Never write directly to ledger or booking tables from browser code.
- Never trust client-supplied member IDs, balances, status, or earned/spent amounts.
- Dashboard responses omit participant account UUIDs; review recipients are derived server-side.
- Escape untrusted content; prefer DOM text APIs over concatenated HTML.
- Never log tokens, passwords, private member data, or dispute evidence.
- The new bridge API uses exact-origin CORS for https://time.alqurmanix.com.

## Global discovery requirements
The current catalog supports category, title query, limit, and offset. It does not currently expose server-side country, city, language, or delivery-mode filters. Treat these as backend gaps; do not fake server filtering in the UI.
Publishing must obtain a real country selection/profile value. The current embedded UI hard-codes country_code: EG and must not be copied into the global frontend.

## UX and accessibility
- Arabic RTL first, structured for English and other locales.
- Mobile-first responsive layout, keyboard navigation, visible focus, semantic labels.
- Visual direction: pearl/white surfaces, AQX purple and sky blue, restrained champagne accents; avoid dark-only styling.
- Explicit loading, empty, error, retry, and pending states.
- Display time zones clearly; never assume both parties share one.
- Admin dispute review is a separate privileged experience using the existing admin-session contract.

## Protected-file rule
All new work belongs in supporting files and folders. The live root entry point remains untouched until a separately approved cutover.

## Membership and commercial policy
- Core membership and the complete time-exchange lifecycle remain free to use: browse, publish offers, request/book services, earn and spend time credits, view balance/ledger, review, and dispute.
- Paid subscriptions are strictly optional add-on tools: advanced analytics, extended organization/scheduling, and team/institution/network management.
- No paid tier may sell priority access to time credits, gate completion of a core exchange, or restrict a free member from earning or spending time credits.
- Time credits are non-monetary service credits: no purchase, sale, cash withdrawal, redemption, or conversion to USD, AQX Wallet funds, or AQX Coin.
- Subscription names, prices, billing intervals, feature entitlements, and institution limits are not approved yet; do not publish price claims or implement billing until separately approved.
- Do not add a buy-hours, sell-hours, cash-out-hours, or time-credit top-up endpoint, UI, database flow, or ledger transaction type.
