# Time Exchange Bridge API — implementation checkpoint

Status: isolated source scaffold and API routes are staged in the development branch only. The public catalog is wired in `app/app.js` source; member routes are not yet connected to the UI. Nothing is deployed.

## Verified central Identity flow

The active AQX Identity Edge Function v139 contains a one-time `POST /v1/redirect/consume` flow. It requires the authenticated central AQX user, consumes the redirect ticket, verifies the central session and consumed `dashboard_access` proof, and creates an opaque service-session token. The current handler calls the three-argument `aqx_identity_redeem_redirect_intent` RPC.

The corresponding database implementation derives the exact service origin from the registered redirect URI and stores that exact origin in `private.aqx_identity_service_sessions`. An active wildcard redirect client `https://*.alqurmanix.com` with callback `/*` is present, and the database redemption routine checks that wildcard before creating the grant.

The existing resolver `public.aqx_points_service_session_user(text,text)`:
- requires `auth.jwt()->>'role' = 'service_role'`;
- requires a 64-character lowercase SHA-256 token hash;
- matches the exact stored service origin;
- rejects revoked or expired service-session rows;
- revalidates/touches the underlying central AQX session;
- updates service-session activity;
- returns the authoritative central user UUID.
Its current execute ACL is limited to `postgres` and `service_role`.

The resolver's name is inherited from the Points service, but it performs central identity resolution only; it does not grant Points permissions.

## API staged in this branch

Path: `supabase/functions/aqx-time-exchange-api/index.ts`

All member operations require the opaque central token in `x-aqx-service-session`. The Edge Function resolves the actor server-side, registers the central UUID in the Engine-side member registry, and then invokes only the server-role-only Time Exchange RPCs. It never accepts a browser-supplied actor UUID and never returns the resolved central UUID.

| Route | Method | Purpose |\n|---|---|---|\n| `/catalog` | GET | Public catalog; deliberately omits provider and account IDs |
|---|---|---|
| `/session/check` | POST | Validate central session and ensure the internal member registry row exists |
| `/member/dashboard` | POST | Read balance, bookings, offers, and ledger for the resolved member |
| `/member/offers` | POST | Create a service offer |
| `/member/offers/{id}/status` | POST | Activate, pause, or close the member's own offer |
| `/member/bookings` | POST | Request a booking |
| `/member/bookings/{id}/action` | POST | Accept, decline, start, confirm, or cancel |
| `/member/reviews` | POST | Review the other participant after completion |
| `/member/disputes` | POST | Open a dispute as a booking participant |

Security controls include:
- exact-origin CORS for `https://time.alqurmanix.com`;
- SHA-256 hashing before calling the Identity resolver;
- no-store responses and a 16 KiB request-body cap;
- UUID and action allowlists;
- no user ID or service-role key in browser responses;
- generic error responses without leaking database messages;
- Engine and Identity service credentials read only from Edge Function secrets.

## Required secrets when deployment is explicitly approved

- `AQX_IDENTITY_SUPABASE_URL`
- `AQX_IDENTITY_SERVICE_ROLE_KEY`
- The AQX-Engine project's standard server-side `SUPABASE_URL` and service-role/secret-key environment.

No secret values belong in GitHub, frontend assets, or this document.

## Database dependency

The routes depend on the migration draft:
`supabase/migrations/20261201000100_time_exchange_central_identity_bridge.sql`

It creates the central UUID registry and the server-role-only RPCs. The AQX-Engine database currently has zero Auth users and Time Exchange user-reference foreign keys originally target that separate Auth table. The migration draft has not been applied.

## Not implemented yet

- No browser callback/session handoff or frontend calls.
- No deployed Edge Function or database changes.
- No live CORS, session, or two-member exchange test.
- No production cutover.

## Deployment gate

Before deployment, confirm the actual browser callback behavior in the AQX Identity security gate and validate the migration and function in a non-production environment. Set the function's JWT verification to disabled only after the opaque-session header flow is ready; the Edge Function itself must continue enforcing exact Origin and central session validation. The API must remain inert until the corresponding server-only database operations exist and are reviewed.
