# Time Exchange Bridge API — implementation checkpoint

Status: isolated source scaffold only; not deployed and not connected to the frontend.

## Implemented in this branch

Path: `supabase/functions/aqx-time-exchange-api/index.ts`

The scaffold currently exposes one route:

`POST /functions/v1/aqx-time-exchange-api/session/check`

It:
- accepts requests only from the exact origin `https://time.alqurmanix.com`;
- accepts the opaque AQX Identity token only through `x-aqx-service-session`;
- hashes the token with SHA-256 before sending it to the Identity resolver;
- calls the existing `aqx_points_service_session_user` resolver using a server-side Identity service-role secret;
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
- No Time Exchange redirect-client registration.
- No frontend calls to this scaffold.
- No deployed Edge Function or database changes.

The resolver is currently reused from the AQX Points integration because it validates the service-session row against the exact service origin. Its function name does not grant Points permissions to Time Exchange; it only resolves the central user identity.

## Deployment gate

Before deployment, confirm the actual callback handoff from the AQX Identity security gate and validate the function in a non-production environment. The API must remain inert until the corresponding server-only Time Exchange database operations exist and are reviewed.
