# AQX Identity Integration — Time Exchange

Checked on 2026-12-01 against the current `confirmed.html`, `aqx-identity` Edge Function, and the AQX Identity database.

## Confirmed central flow

The existing confirmed-email page uses the central AQX Supabase Auth session and calls:

- `POST https://fkiokwwztbyztleeuwks.supabase.co/functions/v1/aqx-identity/v1/session/start`
- Headers: `apikey` and `Authorization: Bearer <central Supabase access token>`
- Body: `{ "return_to": "https://id.alqurmanix.com/secure-aqx.html" }`

For an unrestricted account, the identity engine returns a one-time `redirect_ticket`, `aqx_session_token`, `session_id`, and `login_proof.token` with purpose `dashboard_access`. The confirmed page stores these in sessionStorage and sends the browser to `secure-aqx.html?redirect_ticket=...`. Restricted accounts receive the restricted-session response and must not enter the normal member dashboard.

The central security gate is responsible for the next step. The identity engine exposes:

- `POST /v1/redirect/consume`: requires the same authenticated central AQX user and a one-time redirect ticket; returns `redirect_uri` and a high-entropy `service_session_token`.
- `POST /v1/service/session/check`: validates the token using `x-aqx-service-session` and the browser's HTTPS `Origin`; the service origin must be allowed.

The identity engine permits HTTPS subdomains of `alqurmanix.com` at its origin layer. The final return URL is separately checked against `private.aqx_identity_redirect_clients` via `aqx_identity_redirect_uri_allowed`.

## Current registration state

A read-only lookup for origin `https://time.alqurmanix.com` returned no registered redirect client. Therefore, the service cannot yet complete the central redirect-ticket handoff to Time Exchange.

## Required next implementation steps

1. Inspect the security gate's actual ticket-redemption and callback parameter behavior before writing the service callback. The current `secure-aqx.html` source is obfuscated, so its transport details have not been asserted from guesswork.
2. Implement a dedicated callback in the isolated Time Exchange app that accepts only the documented one-time service handoff, stores the service token safely for the current tab, and immediately validates it with `/v1/service/session/check`.
3. Register the exact HTTPS origin and callback path in `private.aqx_identity_redirect_clients` only after that callback is implemented and reviewed.
4. Use the returned service-session token for service authorization; do not create a second Supabase Auth login, collect AQX passwords, or duplicate the central session.
5. Verify restricted-account behavior, invalid/expired/replayed tickets, wrong-origin tokens, and browser refresh behavior before enabling member actions.

## Change boundary

No AQX Identity Edge Function, authentication file, redirect-client registration, or central session setting was modified during this inspection. The Time Exchange root `index.html` and `CNAME` remain untouched.
