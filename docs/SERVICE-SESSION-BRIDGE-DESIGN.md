# AQX Time Exchange — Central Service-Session Bridge Design

Status: design only; not deployed.
Checked: 2026-12-01.
Target branch: `work/frontend-foundation`.

## Decision

Use the existing AQX Identity service-session validation mechanism from a trusted server-side Time Exchange Edge Function. Do not mint a second AQX Auth account or ask the browser to supply an authoritative user ID.

The bridge is a two-project server-to-server flow:

1. The browser completes the central AQX Identity security-gate handoff and retains only the opaque `service_session_token` for the current tab.
2. The browser sends that token in `x-aqx-service-session` to a dedicated Time Exchange API Edge Function. The browser never sends a trusted `user_id`.
3. The Time Exchange API validates the exact request origin (`https://time.alqurmanix.com`), hashes the opaque token with SHA-256, and calls the Identity project's existing `public.aqx_points_service_session_user(p_token_hash_hex, p_service_origin)` RPC using an Identity-project service-role credential held only in Edge Function secrets.
4. That Identity RPC checks that the caller is `service_role`, finds the unrevoked/unexpired service-session row for the exact origin and token hash, revalidates/touches the underlying central AQX session, updates service-session activity, and returns the authoritative central `user_id`. Its function ACL currently grants execution only to `postgres` and `service_role`.
5. Only after that validation succeeds, the Time Exchange API invokes narrowly scoped Time Exchange server-only RPCs in the AQX-Engine project using the AQX-Engine service credential. The actor ID passed to those RPCs comes exclusively from the Identity RPC result, never from request JSON.
6. Each Time Exchange RPC independently requires the database JWT role to be `service_role`, validates the actor and operation, and applies explicit participant/ownership checks. The existing booking transaction remains atomic.

## Evidence checked

### AQX Identity project

- `public.aqx_points_service_session_user(text,text)` exists and explicitly rejects callers whose JWT role is not `service_role`.
- It validates a 64-character lowercase SHA-256 hex token hash and an HTTPS origin, looks up the matching service-session row with `revoked_at IS NULL` and `expires_at > now()`, calls the central-session touch/validation routine, revokes stale service sessions, updates `last_activity_at`, and returns the stored central user UUID.
- Its ACL currently lists only `postgres` and `service_role`.
- The wallet resolver is hard-bound to `https://wallet.alqurmanix.com`; it is not reusable for Time Exchange.
- The active redirect-client configuration contains `https://*.alqurmanix.com` with callback path `/*`. The exact Time Exchange callback flow still must be verified before relying on it.
- The existing AQX Points Edge Function demonstrates the intended backend pattern: accept `x-aqx-service-session`, hash it, call the Identity resolver using the Identity project's service-role key, then use the returned UUID in server-side database operations.

### AQX-Engine / Time Exchange project

- The active `aqx-engine` is v88. Its member routes currently validate a Bearer token with `db.auth.getUser` against the AQX-Engine Auth project; that token is not the central opaque service-session token.
- Current Time Exchange balance, booking-request, and booking-update functions depend on `auth.uid()`. The private booking implementations are `SECURITY DEFINER` and preserve important invariants: no self-booking, balance check under an advisory transaction lock, participant-only state transitions, schedule-conflict detection, dual confirmation, and idempotent ledger inserts.
- Existing RLS policies scope bookings, offers, ledger, disputes, and reviews to `auth.uid()`. These policies do not automatically authorize a cross-project service-role request.
- Time Exchange ledger entries are written only by the completion transition; the browser must never write ledger rows directly.

## Required implementation shape

### Edge Function

Create a separate function (proposed slug: `aqx-time-exchange-api`) in the AQX-Engine project. Do not replace or expand the existing `aqx-engine` v88 handler as part of the bridge.

Required server secrets:
- Existing AQX-Engine Supabase URL and service-role/secret credential.
- `AQX_IDENTITY_SUPABASE_URL`.
- `AQX_IDENTITY_SERVICE_ROLE_KEY`.

The Identity service key must never be returned to the browser, written to repository files, or logged. Keep the browser-facing API limited to the exact Time Exchange origin; do not copy the Points API's broad “any HTTPS origin” CORS behavior. Reject missing or mismatched Origin headers. Use `Cache-Control: no-store`, bounded JSON bodies, strict action allowlists, and generic client errors.

### Time Exchange database RPCs

Add new, explicitly service-role-only RPC entry points in the AQX-Engine database for member operations. Do not weaken or repurpose the existing `auth.uid()` functions.

At minimum, the API needs server-only operations for:
- Member dashboard snapshot and balance/ledger reads.
- Offer create/update/status changes.
- Booking request.
- Booking actions (accept, decline, start, confirm, cancel).
- Review creation.
- Dispute creation.

Each RPC must:
- Reject unless `auth.jwt()->>'role' = 'service_role'`.
- Accept an actor UUID only from the trusted Edge Function.
- Enforce actor ownership/participant rules inside the database transaction.
- Preserve the existing advisory locks, schedule conflict checks, state machine, dual-confirmation rule, and ledger uniqueness/idempotency.
- Never accept a client-supplied `requester_id`, `provider_id`, `reviewer_id`, `opened_by`, or ledger row.
- Have execute permission revoked from `PUBLIC`, `anon`, and `authenticated`, and granted only to `service_role`.
- Keep ledger mutation inside the booking-completion transaction.
- Be covered by tests for invalid actor, cross-user IDs, stale/revoked service sessions, replay, concurrent booking requests, and duplicate completion.

Because service-role requests bypass RLS, the RPCs must perform explicit authorization checks; RLS alone is not a substitute. Keep existing user-JWT functions and policies intact for any currently supported legacy path until the new route is verified and a cutover is approved.

### Browser and central handoff

- Do not create local email/password login or signup UI.
- Do not store central Supabase access tokens in the Time Exchange app.
- Store the opaque service token only in tab-scoped memory/session storage after the actual central callback contract is verified; never put it in a URL, analytics, logs, or persistent local storage.
- Do not register a more-specific redirect client or change Identity files until the callback behavior and exact return path are confirmed.
- Restricted, expired, revoked, wrong-origin, or replayed sessions must fail closed.

## Release gates

No member write route is considered live until all of the following pass in an isolated test environment:

1. Central login → security gate → Time Exchange callback succeeds with the actual documented handoff.
2. A valid Time Exchange service token resolves the same central user through the Identity resolver.
3. A token for another AQX service or a wrong Origin is rejected.
4. Revoked, expired, stale-central-session, and replay attempts are rejected.
5. Two distinct central users can perform a complete exchange.
6. The requester is debited and provider credited exactly once, and both balances reconcile with the immutable ledger.
7. Cross-user dashboard, booking, offer, review, and dispute access is rejected.
8. Existing admin dispute-session authorization remains separate and unchanged.
9. CORS preflight and browser requests work from the exact production origin.
10. No central Identity function, auth file, root `index.html`, or `CNAME` is changed without explicit approval.

## Explicit non-actions

This document does not create database functions, change grants, add secrets, deploy an Edge Function, register a redirect client, alter the active `aqx-engine` v88 function, modify AQX Identity, merge branches, or publish the frontend.

## Cross-project member-reference constraint discovered

The AQX-Engine project currently has zero rows in its own `auth.users` table, while the AQX Identity project has the central Auth user. Time Exchange's existing user-reference foreign keys point to the separate Engine `auth.users` table. A central Identity UUID therefore cannot safely be written into those tables without creating a duplicate local Auth account.

The chosen design correction is a minimal `public.aqx_time_exchange_members` registry keyed by the central UUID. It contains no email, password, profile, or login/session state. The Edge Function creates/touches a registry row only after the Identity service-session resolver has validated the central session. The proposed migration replaces the seven Time Exchange user-reference foreign keys with references to this registry.

The migration draft also adds service-role-only RPCs for member operations. Those wrappers validate that the original JWT role remains `service_role`, verify the actor exists in the registry, and set the transaction-local `request.jwt.claim.sub` so the existing booking and balance implementation can continue to use `auth.uid()`. The original ledger-completion implementation remains unchanged.

See `docs/CENTRAL-IDENTITY-REGISTRY.md` and `supabase/migrations/20261201000100_time_exchange_central_identity_bridge.sql`. The migration is a draft and has not been applied.
