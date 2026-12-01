# Existing AQX Time Exchange API Contract

Backend inspected: AQX-Engine / aqx-engine v87 (1 Dec 2026).

Base URL:
`https://vuszqzgldbsscuxdfhdz.supabase.co/functions/v1/aqx-engine`

## Public
### GET /time-exchange/catalog
Query: category_id (optional), q (optional title search), limit (1–48), offset (zero-based).
Returns active categories and matching active offers with count/limit/offset.
Current search is title-only. Country, city, language, and delivery-mode server filters are not currently exposed.

## Authenticated member routes
All require the AQX member access token as Bearer token and the Supabase publishable key as apikey.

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

## Integration gaps to close
1. Replace the embedded page's direct email/password flow with the real centralized AQX Identity handoff in the new frontend. Inspect the identity contract first; do not invent it.
2. Add the exact new website origin to the engine's CORS allowlist while retaining every current origin.
3. Add server-side global discovery filters if product requirements confirm them.
4. Remove the embedded UI's hard-coded EG country on publishing; use a validated member country.
5. Build a dedicated admin dispute UI only against the existing admin endpoints and session model.
6. No full two-member end-to-end production exchange has yet been demonstrated. Do not claim the transaction lifecycle is live-tested until it is.


## Authentication caveat

Although these routes exist in the active handler, member routes currently require an access token recognized by the AQX-Engine Supabase Auth project (`db.auth.getUser`). This is not the opaque `service_session_token` issued by AQX Identity after the central security gate. Until a secure server-side bridge is implemented and reviewed, do not connect member actions to the central service-session handoff and do not enable a second local login/signup flow.
