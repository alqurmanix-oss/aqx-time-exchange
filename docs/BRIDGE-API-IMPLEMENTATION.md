# Time Exchange Bridge API — implementation checkpoint

Status: isolated source scaffold only; not deployed and not connected to the frontend.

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

## Implemented in this branch

Path: `supabase/functions/aqx-time-exchange-api/index.ts`

The scaffold currently exposes one route:

`POST /functions/v1/aqx-time-exchange-api/session/check`

It:
- accepts requests only from the exact origin `https://time.alqurmanix.com`;
- permits the Supabase publishable `apikey` and required request headers during preflight;
- accepts the opaque AQX Identity token only through `x-aqx-service-session`;
- hashes the token with SHA-256 before sending it to the Identity resolver;
- calls the existing resolver using a server-side Identity service-role secret;\n- registers the resolved central UUID in the Engine-side identity-reference table through the server-only `aqx_time_exchange_member_touch` RPC;\n- uses the Engine project's own service credential only inside the Edge Function.
- returns only `{ ok: true, authenticated: true }`, never the central user UUID;
- rejects unsupported routes and methods;
- disables caching and avoids logging tokens, UUIDs, or provider error messages.

## Required secrets when deployment is explicitly approved

- `AQX_IDENTITY_SUPABASE_URL`
- `AQX_IDENTITY_SERVICE_ROLE_KEY`

No secret values belong in GitHub, frontend assets, or this document.

## Not implemented yet

- No member dashboard, balance, ledger, offer, booking, review, or dispute operations.
- No AQX-Engine database service-role RPCs.
- No browser callback/session handoff.
- No frontend calls to this scaffold.
- No deployed Edge Function or database changes.

## Deployment gate

Before deployment, confirm the actual browser callback behavior in the AQX Identity security gate and validate the function in a non-production environment. The API must remain inert until the corresponding server-only Time Exchange database operations exist and are reviewed.
