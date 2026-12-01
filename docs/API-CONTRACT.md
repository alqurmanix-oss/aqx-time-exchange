# Existing AQX Time Exchange API Contract

Backend inspected: AQX-Engine / aqx-engine v88 (1 Dec 2026).

Base URL:
`https://vuszqzgldbsscuxdfhdz.supabase.co/functions/v1/aqx-engine`

## Public
### GET /time-exchange/catalog
Query: category_id (optional), q (optional title search), limit (1–48), offset (zero-based).
Returns active categories and matching active offers with count/limit/offset.
Current search is title-only. Country, city, language, and delivery-mode server filters are not currently exposed.

## Authenticated member routes
The existing v88 handler requires an AQX-Engine Supabase Auth access token as Bearer token and the Supabase publishable key as apikey.

- GET /time-exchange/dashboard
- POST /time-exchange/offers
  - title (5–140 chars), description (20–5000 chars), category_id UUID
  - duration_minutes integer 15–480, multiple of 15
  - delivery_mode: online | in_person | both
  - country_code optional ISO alpha-2, city optional, languages optional array (max 10)
- POST /time-exchange/offers/{id}/status — status: active | paused | closed
- POST /time-exchange/bookings — offer_id UUID, optional scheduled_start ISO timestamp, optional notes
- POST /time-exchange/bookings/{id}/action — action: accept | decline | start | confirm | cancel
- POST /time-exchange/reviews — booking_id UUID, reviewee_id UUID, rating 1–5, optional comment
- POST /time-exchange/disputes — booking_id UUID, reason 10–3000 chars

## Admin-only
Uses existing AQX admin-session bearer token, not an ordinary member session:
- GET /time-exchange/admin/disputes?status=open|under_review|resolved_requester|resolved_provider|closed|all
- POST /time-exchange/admin/disputes/{id}/resolve
  Body: outcome provider|requester and resolution_note (10–2000 chars).

## Integration gaps and release gates
1. Replace the embedded page's direct email/password flow with the real centralized AQX Identity handoff in the new frontend. The callback behavior must be verified from the actual security-gate implementation, not inferred.
2. The exact Time Exchange origin is already included in the active engine CORS allowlist; still verify browser preflight against the deployed endpoint.
3. Add global discovery filters only after server-side query support is implemented and verified.
4. Remove the embedded UI's hard-coded EG country on publishing; use a validated member country.
5. Build a dedicated admin dispute UI only against the existing admin endpoints and session model.
6. No full two-member end-to-end production exchange has yet been demonstrated. Do not claim the transaction lifecycle is live-tested until it is.

## Authentication caveat

The current member routes validate a Bearer token with `db.auth.getUser` against the AQX-Engine Supabase Auth project. This is not the opaque `service_session_token` issued by AQX Identity after the central security gate. Until a secure server-side bridge is implemented and reviewed, do not connect member actions to the central service-session handoff and do not enable a second local login/signup flow.

The proposed bridge is documented in `docs/SERVICE-SESSION-BRIDGE-DESIGN.md`. It is a design only: no member API bridge, server-only RPCs, cross-project secrets, or Identity changes have been deployed.

## Central identity compatibility finding

The AQX-Engine project currently has zero local Auth users, while every Time Exchange member-reference foreign key originally pointed to that separate project's `auth.users` table. Central AQX Identity UUIDs therefore need a dedicated non-authentication member registry before any member write can succeed without creating duplicate local Auth accounts.

The proposed registry and server-only RPC migration are documented in `docs/CENTRAL-IDENTITY-REGISTRY.md` and drafted at `supabase/migrations/20261201000100_time_exchange_central_identity_bridge.sql`. This migration has not been applied.

## Proposed central-session API

The new isolated Edge Function routes are staged in `supabase/functions/aqx-time-exchange-api/index.ts`. They are not deployed. The public catalog is wired in the development frontend source; member routes are not yet connected to the UI.

The public `GET /catalog` route exposes only published offer fields and omits provider/account IDs. All member routes use `x-aqx-service-session`, resolve the central user ID only on the server, and call server-role-only RPCs. The browser does not submit an actor ID.

See:
- `docs/BRIDGE-API-IMPLEMENTATION.md`
- `docs/CENTRAL-IDENTITY-REGISTRY.md`
- `supabase/migrations/20261201000100_time_exchange_central_identity_bridge.sql` (draft only)


## Time-credit monetization restriction
The public and member APIs must not expose any route to purchase, top up, sell, withdraw, redeem, or convert time credits into money. Time credits are earned through completed services and spent only to receive other services. Core marketplace and member lifecycle features remain free; subscription billing, if introduced later, may cover optional tools only and requires separately approved prices and entitlements.
