# AQX Time Exchange

The live root `index.html` and `CNAME` are deliberately preserved.

## Current work branch
`work/frontend-foundation`

## Isolated frontend preview
A new public-marketplace shell is being developed under `app/` so it can be reviewed without replacing the live root entry point:
- `app/index.html`
- `app/styles.css`
- `app/app.js`

Open the subpath `/app/` after the branch is deployed to a preview or Pages environment. The current root site is not switched over by these commits.

## Backend
The public marketplace frontend is wired in source to the new isolated AQX Time Exchange API at `https://vuszqzgldbsscuxdfhdz.supabase.co/functions/v1/aqx-time-exchange-api/catalog`. The AQX-Engine database remains the source of truth for offers, bookings, time-credit balances, ledger entries, and disputes. The new API and database migration are not deployed.

## Authentication and security
The member sign-in/session adapter is intentionally not implemented yet. It must use the exact AQX Identity security-check handoff, not direct email/password authentication or a parallel session.

- [AQX Identity integration findings](docs/AQX-IDENTITY-INTEGRATION.md)
- [Central service-session bridge design](docs/SERVICE-SESSION-BRIDGE-DESIGN.md)
- [Central Identity member registry finding](docs/CENTRAL-IDENTITY-REGISTRY.md)
- [Bridge API implementation checkpoint](docs/BRIDGE-API-IMPLEMENTATION.md)
- [Central Identity registry migration draft](supabase/migrations/20261201000100_time_exchange_central_identity_bridge.sql)
- [Existing API contract and limitations](docs/API-CONTRACT.md)

The bridge document is a technical design only. No cross-project secrets, database RPCs, Edge Function, callback registration, or production member actions have been deployed.

## Membership and time-credit policy
The core time-exchange service is free. Optional paid subscriptions may add advanced analytics, organization/scheduling tools, and team/institution features. Time credits are earned only through completed services and can be spent only on other services; they cannot be bought, sold, withdrawn, or converted into money. Subscription prices and final entitlements have not been approved.
