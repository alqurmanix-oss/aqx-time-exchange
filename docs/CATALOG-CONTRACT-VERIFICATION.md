# Catalog API and Frontend Verification

Checked against the active AQX Engine source and the AQX-Engine database on 2026-12-01.

## Legacy public catalog route (read-only inspection)

- Method: `GET`
- Path: `/time-exchange/catalog` on the existing `aqx-engine` v88 function.
- Optional query parameters: category_id, q, limit, offset.
- Its historical response included `provider_id`. Do not use this legacy route for the central-identity frontend because provider IDs are account identifiers.

## New isolated public catalog contract

- Method: `GET`
- Path: `/catalog` on `aqx-time-exchange-api`.
- Optional query parameters:
  - `category_id`: UUID category filter
  - `q`: title search, trimmed and capped at 80 characters
  - `limit`: clamped to 1–48 (default 24)
  - `offset`: non-negative offset (default 0)
- Public response contract:
  - `ok: boolean`
  - `categories: [{ id, slug, name, description, sort_order }]`
  - `offers: [{ id, category_id, title, description, delivery_mode, country_code, city, duration_minutes, credits_per_hour, languages, created_at, category: { name, slug } }]`
  - `count: number`
  - `limit: number`
  - `offset: number`

The new route deliberately omits `provider_id` and other account UUIDs. The isolated frontend at `app/app.js` is wired to this route and consumes the displayed offer fields only.

## Database snapshot

Read-only count query on 2026-12-01:
- Active categories: 8
- Active offers: 0

Therefore the expected initial live-market state is eight category filters and the frontend's empty-market message until a member publishes an active offer. This count is a point-in-time snapshot, not a permanent invariant.

## Browser key check

The frontend key `sb_publishable_cI7C0sL9M4OLvsa-JGAAFQ_KfqlkI7X` matches the project's enabled Supabase publishable key. No service-role or secret key is present in the isolated frontend.

## Security and integration boundary

The existing engine also contains a legacy standalone Time Exchange HTML route with direct Supabase email/password sign-in. Do not link the new frontend to that route or copy its authentication flow. The production member experience must wait for the exact AQX Identity security-check session handoff to be inspected and implemented. Do not create a parallel account, password, or session flow.

The central UUID registry and server-only member RPCs are drafted in `supabase/migrations/20261201000100_time_exchange_central_identity_bridge.sql`; the migration has not been applied. The new Edge Function has not been deployed.

## Not yet verified

- A real browser request from `https://time.alqurmanix.com` (or a deployed preview) has not yet been executed.
- CORS preflight from the deployed origin has not yet been tested end-to-end.
- No active offers currently exist, so offer-card rendering has not yet been exercised against a live row.
- The member routes have not been connected to the frontend or tested with two central users.
- The branch has not been merged to `main`, and no root deployment has been changed.
