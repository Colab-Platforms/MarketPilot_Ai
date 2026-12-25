# Billing, plans and credits

Read before touching `modules/billing`, any code that charges credits, or a plan limit.

## 1. Plans (prices before 18% GST, in `modules/billing/plans.ts`)

| | Free | Starter | Growth | Enterprise |
|---|---|---|---|---|
| Price per month | 0 | 1,499 | 2,499 | form only |
| Credits per month | 20 | 150 | 250 | custom |
| Competitors tracked | 1 | 5 | 10 | 25 |
| Scheduled posts per month | 2 | unlimited | unlimited | unlimited |
| AI captions | no | yes | yes | yes |
| Analytics | limited | advanced | advanced | advanced |
| Daily ideas | once | daily | daily | daily |
| Lead bot | no | no | yes | yes |
| Top-ups | no | yes | yes | yes |

Enterprise has no checkout. The public form (`POST /v1/billing/enterprise`, page `/enterprise`) stores the inquiry in `enterprise_inquiry` and emails `SALES_EMAIL`.

## 2. How credits are sized

The price minus about 50% margin is the AI-cost budget: Starter 728.50, Growth 1,228.50. One credit is ₹5 of our real AI cost, so 145.7 rounds to 150 and 245.7 to 250. Free gets 20 (about ₹100 of cost).

## 3. How credits are charged

Credits are metered, never priced per action.

```
credits = provider cost in USD x market USD-INR rate x PROVIDER_FEE_MULTIPLIER (1.055) / CREDIT_VALUE_INR (5)
```

- The provider's own `costUsd` is used. If none is reported it is estimated from tokens (`cost-estimate.ts`); video with no price is charged at `FALLBACK_VIDEO_USD_PER_SECOND`.
- The market rate is the newest row of `fx_rate`. `FxRateService` stores a new row when the last is over 24 hours old (hourly check, ECB data via Frankfurter). If the fetch fails the old row stays in force; `FX_SEED_USD_INR` is used before the first row.
- Each charge stores `cost_usd` and `usd_inr` on its ledger row.
- Charged where the cost is already recorded: chat (`RunStore.addUsage`), images (`ImageJobRunner`), reel ideas, storyboard and scene edits, reel pictures, clips and sound, AI captions. System-started work (daily ideas, onboarding scan, competitor discovery) is not charged.
- Before work starts, `CreditService.assertCanSpend` refuses with `insufficient_credits` (402) when nothing is left. Reel visual steps pass an estimate so a nearly empty balance cannot start a clip. The final call of a job can overshoot once; the overshoot is kept as a small negative plan balance.
- A billing failure after the work is done is logged and never undoes the result (`CreditService.meter`).

## 4. Ledger

`credit_ledger_entry` is append-only (UPDATE and DELETE are revoked from the runtime role) and idempotent on `(workspace_id, idempotency_key)`. Balance is the sum of `delta` per bucket: `plan` credits (spent first, expire when the plan lapses or a free month rolls over) and `topup` credits (never expire). Changes to one workspace's balance take a row lock on `subscription`.

Periods are lazy: the first request after `period_end` moves the workspace on (`SubscriptionService.current`). A lapsed paid plan becomes Free; a Free workspace gets its next 20 credits and unused ones expire. Renewing the same plan early extends the end by 30 days; switching starts a new 30 days today. Downgrading while a higher plan is active is refused.

## 5. Payments

1. `POST /v1/billing/checkout` (owner or admin; `Idempotency-Key` required) prices the plan or top-up plus GST, creates a `payment_order` and a Cashfree order, and returns the payment session.
2. The browser opens Cashfree, then returns to `/billing/return?order_id=...`.
3. The return page calls `GET /v1/billing/orders/:id`. Cashfree also calls `POST /v1/billing/webhook` (signature = base64 HMAC-SHA256 of timestamp + raw body with the secret key). Both ask Cashfree for the order and compare the amount before crediting, inside the workspace lock, so crediting happens once.

Config: `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, `CASHFREE_ENV` (sandbox or production), `API_PUBLIC_URL`, `GST_PERCENT`, `SALES_EMAIL`. See ADR 0018.

## 6. Invoices

Every confirmed payment gets an invoice (`modules/billing/invoice`), created in the same transaction that marks the order paid. An invoice is never updated or deleted, and it outlives a deleted account.

- Numbers run without gaps per financial year (April to March, Indian time): `INV-2026-0001`. Sandbox payments use a `TEST-` series and the page says they are not valid tax invoices.
- Tax is CGST + SGST when the place of supply is the seller's state (27), otherwise IGST. The place of supply is the state in the workspace's billing details, or the seller's state when none are saved.
- Seller details are in `invoice/seller.ts`. The SAC code is still empty and is left off the invoice until set.
- Owners and admins see them under Settings, Billing, and save them as PDF from the browser (`/invoice/[id]`). The payer is emailed a link.
- Payments confirmed before this existed have no invoice.

## 7. Plan limits that are not credits

`EntitlementService` is the only reader of a plan's limits: competitors (manual add and discovery), AI captions, scheduled posts per month (counted from `scheduled` post events), daily ideas. A breach returns `plan_limit_reached` (403).

## 8. Known gaps

- Analytics "limited vs advanced" and the lead bot are not enforced yet (no screens to gate).
- Prices on the public landing page (`features/marketing/pricing-data.ts`) are a copy of `plans.ts`; keep them in step.
- Top-up credits never expire.
- Paying again each month is manual; there is no auto-renewal. With `RENEWAL_REMINDERS_ENABLED=true` the owner is emailed 3 days and 1 day before a paid period ends (`renewal-reminder.scanner.ts`).
