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
The frontend reads the existing AQX-Engine Time Exchange catalog API. The current engine remains the backend source of truth for offers, bookings, time-credit balances, ledger entries, and disputes.

## Important
The member sign-in/session adapter is intentionally not implemented yet. It must use the exact AQX Identity security-check handoff, not direct email/password authentication or a parallel session. See `docs/FRONTEND-ARCHITECTURE.md`.
