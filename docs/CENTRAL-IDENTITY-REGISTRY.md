# AQX-Engine Central Identity Registry — design finding

Status: design and migration draft only. Nothing in this file has been applied to AQX-Engine.

## Critical compatibility finding

The AQX-Engine project currently has **0 rows in `auth.users`** and 0 Time Exchange offers, bookings, ledger entries, reviews, or disputes. The AQX Identity project has 1 central Auth user.

Every Time Exchange user-reference column currently has a foreign key to the separate AQX-Engine `auth.users` table:
- offers.provider_id
- bookings.requester_id and provider_id
- ledger.user_id
- reviews.reviewer_id and reviewee_id
- disputes.opened_by

Therefore, passing the authoritative central Identity UUID into the existing Time Exchange tables would fail its foreign keys unless the same UUID existed in the separate Engine Auth project. Creating a second local Auth account would violate the single central-account design.

## Proposed correction

Introduce `public.aqx_time_exchange_members` as a minimal, non-authentication registry keyed by the central AQX Identity UUID. It stores no email, password, profile, or independent account state.

After the Edge Function validates the opaque central service-session token, it calls the Engine-side `aqx_time_exchange_member_touch(p_user_id)` RPC. The registry row is then available for the existing Time Exchange foreign keys. The registry must never be seeded from the Engine project's `auth.users`, because those UUIDs are not authoritative central identities; registration is exclusively through this validated server-side path.

The draft migration:
- redirects the seven Time Exchange user foreign keys from Engine `auth.users` to the central member registry;
- adds a service-role-only member-touch function;
- adds server-only member RPCs for dashboard snapshot, balance, offer create/status, booking request/actions, review, and dispute;
- uses a private actor helper that verifies the incoming JWT role is still `service_role`, confirms the central member registry row, then sets the transaction-local `request.jwt.claim.sub` so existing booking/balance routines can continue using `auth.uid()`;
- keeps the existing booking implementation and its advisory locks, conflict checks, two-party confirmation, and idempotent ledger inserts;
- leaves the admin dispute-session endpoints/functions untouched.

## Why this does not create local login

The registry is only a foreign-key anchor for the central UUID. It cannot authenticate a user and has no email/password/session fields. AQX Identity remains the sole authentication authority.

## Files

- Proposed SQL migration: `supabase/migrations/20261201000100_time_exchange_central_identity_bridge.sql`
- Edge Function scaffold: `supabase/functions/aqx-time-exchange-api/index.ts`

## Required review before any database execution

1. Review the FK replacement and deletion behavior (`ON DELETE RESTRICT`) against the AQX account-deletion lifecycle.
2. Verify the actor projection through `request.jwt.claim.sub` in a disposable Supabase environment with a service-role JWT.
3. Test that `auth.jwt()->>'role'` remains `service_role` after actor projection.
4. Test cross-user access denial for every RPC.
5. Test concurrent bookings, schedule conflicts, duplicate reviews/disputes, and exactly-once ledger completion.
6. Only after approval, apply the migration to a non-production project and deploy the Edge Function with server-side secrets.

This draft has not been run against the live database.
