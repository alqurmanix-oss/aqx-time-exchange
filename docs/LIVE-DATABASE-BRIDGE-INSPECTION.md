# AQX Time Exchange — live database bridge inspection

Inspection date: 2026-12-01  
Project: `AQX-Engine` (`vuszqzgldbsscuxdfhdz`)  
Scope: read-only inspection only. No migration, schema, data, function, or deployment changes were made.

## Confirmed project state

- Supabase project status: `ACTIVE_HEALTHY`.
- Database engine: PostgreSQL 17.
- The five Time Exchange transaction tables inspected currently contain zero rows:
  - `aqx_time_exchange_offers`
  - `aqx_time_exchange_bookings`
  - `aqx_time_exchange_ledger`
  - `aqx_time_exchange_reviews`
  - `aqx_time_exchange_disputes`
- The verbose table inspection reports RLS enabled on the Time Exchange tables.

## Confirmed foreign-key constraints

The seven user-reference constraints in the draft migration match the live database:

| Table | Existing constraint | Referenced key |
|---|---|---|
| offers.provider_id | `aqx_time_exchange_offers_provider_id_fkey` | `auth.users(id)` |
| bookings.requester_id | `aqx_time_exchange_bookings_requester_id_fkey` | `auth.users(id)` |
| bookings.provider_id | `aqx_time_exchange_bookings_provider_id_fkey` | `auth.users(id)` |
| ledger.user_id | `aqx_time_exchange_ledger_user_id_fkey` | `auth.users(id)` |
| reviews.reviewer_id | `aqx_time_exchange_reviews_reviewer_id_fkey` | `auth.users(id)` |
| reviews.reviewee_id | `aqx_time_exchange_reviews_reviewee_id_fkey` | `auth.users(id)` |
| disputes.opened_by | `aqx_time_exchange_disputes_opened_by_fkey` | `auth.users(id)` |

Important deletion detail: the current offers/provider FK uses `ON DELETE CASCADE`; the other six listed user-reference FKs have no explicit delete action in their definitions. The draft intentionally changes these references to the central-member registry with `ON DELETE RESTRICT`. This is a deliberate lifecycle change and must remain part of the explicit pre-apply review.

The non-user relationships (booking-to-offer, ledger/review/dispute-to-booking, and dispute-to-admin-session) are not part of the seven-FK replacement.

## Confirmed existing booking and balance routines

The live database contains:

- `private.aqx_time_exchange_request_booking_impl(uuid,timestamptz,text)`
- `private.aqx_time_exchange_update_booking_impl(uuid,text)`
- `public.aqx_time_exchange_balance(uuid)`

The booking implementation obtains its actor through `auth.uid()`, locks the requester's balance scope, checks available time credits, and creates the booking. The update implementation enforces provider/requester action roles, takes a provider scheduling advisory lock on acceptance, checks schedule overlaps including disputed bookings, and inserts earned/spent ledger rows idempotently after both parties confirm completion.

The balance routine also checks that its requested user matches `auth.uid()`. Therefore the proposed transaction-local actor projection is a required compatibility mechanism for the service-role bridge; it is not optional decoration.

## Existing row-security policies observed

The inspected policies are participant-oriented and use `auth.uid()` for booking, dispute, ledger, and offer access. Reviews have authenticated read access and a participant-only insert condition. The bridge must continue to expose only its server-side RPC surface to the Edge Function; it must not grant browser roles direct access to the member registry or bridge RPCs.

## Required gates before any live change

1. Review the provider FK's current cascade behavior against the AQX central account-deletion lifecycle.
2. Verify the actor projection in a disposable database using the actual service credential format used by the deployed Edge Function.
3. Verify that the caller's JWT role remains `service_role` after setting the transaction-local subject.
4. Test cross-member isolation for every bridge RPC.
5. Test concurrent bookings, schedule conflicts, duplicate reviews/disputes, and exactly-once ledger completion.
6. Run Supabase security/performance/health issue checks after a test migration.
7. Do not apply this draft to the live `AQX-Engine` project or deploy the new Edge Function without explicit approval.

This document records observations only; it does not authorize any production change.
