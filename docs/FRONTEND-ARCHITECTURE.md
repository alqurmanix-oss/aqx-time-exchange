# AQX Time Exchange — Frontend Architecture

## Deployment boundary
- Frontend origin: https://time.alqurmanix.com
- Repository: alqurmanix-oss/aqx-time-exchange
- Backend: existing Supabase project AQX-Engine (vuszqzgldbsscuxdfhdz), Edge Function aqx-engine v87.
- The root index.html and CNAME are protected: do not edit, replace, rename, or delete them without separate explicit approval.
- Do not create duplicate time-exchange tables, ledgers, booking engines, or identity systems.

## Existing backend capabilities
- GET /time-exchange/catalog — public active categories and offers.
- GET /time-exchange/dashboard — authenticated member balance, bookings, offers, ledger.
- POST /time-exchange/offers and POST /time-exchange/offers/{id}/status.
- POST /time-exchange/bookings and POST /time-exchange/bookings/{id}/action.
- POST /time-exchange/reviews and POST /time-exchange/disputes.
- Admin-only GET /time-exchange/admin/disputes and POST /time-exchange/admin/disputes/{id}/resolve.

Base API URL:
https://vuszqzgldbsscuxdfhdz.supabase.co/functions/v1/aqx-engine

## Product invariants
- Time credits are independent of USD, AQX Wallet funds, and AQX Coin/points.
- One hour of service earns one hour of time credit; fractional durations are prorated.
- Time credits cannot be bought, sold, withdrawn, or converted to money.
- Basic membership remains free. Optional subscriptions may add tools, but cannot block core browse/publish/request/earn/spend functionality.
- Marketplace is global from launch. Never hard-code Egypt as every member's country.
- Preserve dispute freezes, ledger sign integrity, idempotency, schedule-conflict controls, and RLS.

## Identity integration — blocking requirement before production auth
The embedded page currently contains direct Supabase email/password sign-in and sign-up. A separate production frontend must use the established centralized AQX Identity security-check/session handoff, not a parallel auth flow.
Inspect the existing identity contract before implementing the adapter. Do not guess redirect URLs, storage keys, proof names, or session semantics. Do not modify AQX-Identity or its existing auth/session functions as part of this frontend task. Never expose service-role/secret keys in browser code.

## API and browser security
- Authenticated member calls send Authorization: Bearer <AQX member access token> and apikey: <project publishable key>.
- Public catalog reads need no member session.
- Never write directly to ledger or booking tables from browser code.
- Never trust client-supplied member IDs, balances, status, or earned/spent amounts.
- Escape untrusted content; prefer DOM text APIs over concatenated HTML.
- Never log tokens, passwords, private member data, or dispute evidence.
- CORS must allow only the exact production origin https://time.alqurmanix.com, preserving all existing approved origins.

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
