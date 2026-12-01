# Implementation Roadmap

This is an additive plan. It does not authorize edits to root index.html, CNAME, AQX Identity, or existing authentication/session functions.

## Phase 1 — Foundation
- Preserve the existing live entrypoint and domain file.
- Add modular source structure, design tokens, API client, validation, and accessibility checks.
- Inspect and document the actual centralized AQX Identity session handoff.
- Design a server-side bridge that validates the opaque central service-session token and resolves the central user ID without trusting browser input.\n- Replace the separate Engine Auth foreign-key dependency with a minimal central-UUID member registry; do not create local Auth accounts.\n- Add server-role-only RPCs that project the trusted actor UUID transaction-locally while preserving the original service_role claim and existing booking invariants.
- Implement the bridge only after its security review; keep Identity auth files and existing functions unchanged unless separately approved.
- Keep exact-origin CORS for https://time.alqurmanix.com without removing existing origins.
- Add checks that prevent accidental edits to protected files and prevent secret keys from entering browser assets.

## Phase 2 — Global marketplace
- Global category and keyword discovery.
- Country/city, language, and delivery-mode filters backed by validated server-side query support.
- Pagination, localized dates/time zones, responsive service cards.
- No Egypt-only assumptions.

## Phase 3 — Member workspace
- Time balance and ledger history.
- Publish, pause, close offers.
- Booking request, accept/decline, start, both-party confirmation, cancellation.
- Reviews and dispute submission.
- Clear reserved-credit and disputed states.
- Strict separation from AQX Wallet/USD.

## Phase 4 — Governance
- Admin-only dispute review UI using the existing admin-session API.
- Preserve evidence access controls and decision notes.
- Review the existing AQX audit model before adding any audit mechanism; avoid competing admin authority.
- Never mutate ledger rows from the browser.

## Phase 5 — Verification and release
- Verify DNS/TLS and deployed frontend.
- Verify CORS preflight and authenticated API calls from the exact domain.
- Test anonymous catalog and centralized AQX login.
- In an isolated test environment, execute a two-member full exchange and verify both ledger entries and balances.
- Test insufficient balance, concurrent requests, schedule conflicts, cancellation, and dispute freeze/resolution.
- Confirm root index.html and CNAME remain unchanged.
- Only then propose production cutover.

## Commercial policy — binding product invariant
- Keep the entire core exchange free for every member, including browse, publish, request, book, earn, spend, balance/ledger, reviews, and disputes.
- Paid subscriptions may provide optional advanced analytics, organization/scheduling tools, and team/institution/network management only.
- Never implement purchase, sale, cash-out, redemption, or money conversion of time credits. Do not add a paid hour top-up, hour transfer marketplace, or equivalent endpoint.
- Subscription prices and exact entitlements remain unapproved; do not hard-code proposed prices into the product or enable billing before approval.
