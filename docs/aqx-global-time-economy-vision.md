# AQX Global Time Economy — Product Vision

**Positioning:** AQX is a global time-exchange network built around protected time credits, verified contribution, trusted service delivery, and interoperable communities.

**Promise:** Your Time Creates Value — وقتك يصنع قيمة.

## Product principles

1. One hour of completed service earns one hour of time credit. Time credits are not cash, are not redeemable for money, and are not sold.
2. A booking is a lifecycle, not a chat link: request → provider acceptance → time hold → scheduling → execution → settlement → review.
3. Held time cannot be spent elsewhere. Settlement and release must be atomic, idempotent, and auditable.
4. Both parties see the agreed duration, schedule, state changes, and ledger references.
5. No member can read or mutate another member's private data by guessing IDs. Every privileged operation verifies the AQX Identity session and booking participation.
6. Global time display uses IANA time zones and each participant's own local zone; the stored instant remains UTC.
7. AI may assist discovery and workflow, but cannot unilaterally judge service quality, resolve disputes, or move time balances.
8. Reputation is multi-dimensional and explainable; paid membership never buys trust or an unfair ranking advantage.

## Core product systems

### Exchange and settlement
- AQX Time Vault: reserve the requester's agreed minutes after acceptance; release on valid cancellation or settle to the provider after completion.
- AQX Time Ledger: append-only transaction history with idempotency keys and balance reconciliation.
- AQX Time Grid: schedule proposals with local-time rendering for each party.
- Multi-party exchange: allow A to serve B, B to serve C, and C to serve A without requiring direct pairwise reciprocity.

### Identity, skills, and trust
- AQX Skill Passport: portable, member-controlled evidence of completed services, skills, and verified credentials.
- AQX Trust Score: transparent indicators for completion, punctuality, dispute outcomes, and peer feedback; no opaque single-score punishment.
- AQX Shield: rate limits, abuse reports, blocking, suspicious activity review, and account safety workflows.
- Dispute evidence: structured statements, links, and permitted attachments with a clear review trail.

### Discovery and delivery
- AQX Global Market: search by skill, category, language, country, city, delivery mode, availability, and trust signals.
- AQX Smart Match: ranked suggestions based on task fit, availability, time zone overlap, language, and member preferences.
- AQX Execution Room: booking-scoped messages, evidence, milestones, delivery confirmation, and safety actions.
- AQX Time Teams: multi-member workspaces with task allocation and transparent minute accounting.
- AQX Mentorship: one-to-one and group learning exchanges.

### Network and institutions
- AQX Communities: independent local, university, professional, and nonprofit communities.
- AQX Federation: a consent-based protocol for participating time banks to exchange verified credits under explicit conversion and dispute rules.
- AQX Open Connect: documented APIs and webhooks for institutions and community platforms.
- AQX Social Impact: volunteer hours and nonprofit programs reported separately from ordinary service exchange.

### Intelligence and member experience
- AQX Personal Assistant: help members write offers, plan availability, and understand their ledger.
- AQX Predict: aggregate demand insights and learning recommendations, using privacy-preserving analytics.
- AQX Intelligence: operational measures for successful exchanges, match rate, liquidity, disputes, resolution time, retention, and cross-border activity.
- AQX Achievements: verifiable milestones that do not create spendable time credits.

## Delivery roadmap

### Phase 1 — Trustworthy service execution
- Complete booking-scoped messaging, reporting, and blocking.
- Make time holds visible in the member ledger.
- Validate the booking lifecycle and ensure terminal bookings are read-only.
- Run two-account end-to-end tests before declaring the phase complete.

### Phase 2 — Scheduling and personal context
- Remove fabricated default appointments from the request flow.
- Let providers propose real appointment slots and let requesters confirm or counter-propose.
- Store each member's IANA time zone and render the same instant in each participant's local time.
- Complete profile editing and member notifications.

### Phase 3 — Trust and evidence
- Complete dispute evidence, responses, review workflow, and moderation tools.
- Add transparent trust indicators, account safety controls, and abuse-rate limits.
- Add booking milestones and delivery confirmation.

### Phase 4 — Global discovery
- Use the global search RPC for the marketplace rather than relying only on the bootstrap sample.
- Complete country, city, delivery-mode, language, skills, media, and availability filters.
- Add explainable Smart Match suggestions.

### Phase 5 — Network economy
- Build multi-party exchange and team accounting.
- Launch community and institutional workspaces.
- Define a federation protocol before connecting external time banks.

### Phase 6 — Intelligence and ecosystem
- Add privacy-preserving analytics, member assistant workflows, and demand forecasting.
- Publish stable APIs and webhooks.
- Expand multilingual support and international operations.

## Success measures

- Completed service minutes and successful exchanges
- Percentage of accepted bookings that reach completion
- Match success rate and time to find a provider
- Held-time reconciliation and ledger integrity
- Dispute rate and median resolution time
- Member retention and repeat exchange rate
- Cross-border exchanges and local-time scheduling accuracy
- Verified skill evidence and service reliability

## Explicit non-goals

- Do not describe time credits as money, investment, a financial asset, or a cash-equivalent.
- Do not sell or auction the value of a member's hour based on nationality, wealth, or profession.
- Do not introduce blockchain or tokenization without a concrete interoperability need, threat model, and governance design.
- Do not let AI approve payouts, penalize members, or resolve disputes without accountable human review.
- Do not launch federation or insurance-like guarantees until legal, operational, funding, and dispute rules are documented.

## Phase completion standard

A feature is not complete because its page renders. It must have server-side authorization, database invariants, failure handling, auditability, accessible UI states, and tests using at least two independent member accounts.
