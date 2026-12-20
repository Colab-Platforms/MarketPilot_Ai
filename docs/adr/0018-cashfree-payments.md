# 0018 Cashfree for payments

Status: accepted, 2026-12-19. Replaces the Razorpay choice in ARCHITECTURE.md section 8.

## Context

The owner already has a verified Cashfree account (used by another project). Cashfree supports UPI, cards and netbanking for India. The account has one API key pair, so it is shared between projects.

## Decision

- Cashfree Payment Gateway, behind `CashfreeGateway` (`modules/billing/cashfree.gateway.ts`). No npm dependency: the server calls the REST API (version `2025-01-01`) and the browser loads Cashfree's own script only at payment time.
- Each plan purchase and each top-up is a one-off order. There are no auto-renewing subscriptions; a paid plan lasts 30 days and then drops to Free until paid again.
- Order ids are `mp_<workspace>_<random>` so a webhook can open the right tenant, and so our orders are told apart from the other project's.
- A payment counts only after the API asks Cashfree for the order and the amount matches ours. The webhook (signature verified over the raw body) and the browser return page both go through that same check, and either can arrive first.
- Our `notify_url` is sent with each order, so the account-wide webhook the other project uses is untouched.

## Consequences

- Production needs the domain whitelisted in Cashfree and the production keys; sandbox works with test keys.
- Users must pay each month. Cashfree Subscriptions can be added later behind the same gateway if renewals churn.
- Both projects share one key pair; rotating it breaks both.
