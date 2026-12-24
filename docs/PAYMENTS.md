# BinderGlow: optional Stripe Connect payments

This module implements a **conditional, real Stripe API integration** against the official Stripe v1 API, pinned to `2026-12-16.endive`. It defaults to disabled. The tests described below used an isolated in-memory SQLite database and a mock-only fetch function; no real checkout, seller account, payment, refund or shipment occurred. Do not claim live Stripe acceptance until a complete isolated sandbox verification and approved live launch have both happened.

## Installation

Apply `0004_payments.sql` *after* initial, portfolio, image, and social migrations using the repository's existing migration runner. It replaces the existing trade-accept trigger with an equivalent trade-only trigger, and provides a separate atomic paid-sale trigger. Import `paymentRoute` from `payments.mjs` and call in the Worker dispatcher after current-user/session resolution and origin guards, before general 404 dispatch:

```js
const pr = await paymentRoute(req,env,{
  db,u,auth,json,fail,text,num,all,one,run,b,requireUser,uid,iso,throttle,audit,collection,userView
});
if (pr) return pr;
```

The existing market and offer handlers must keep ordinary sale acceptance disabled: the dedicated seller approval endpoint reserves but does not accept/payment-confirm an offer. SQL protects from concurrent mutation. Market list should filter active payment reservations; otherwise a reserved listing remains visible as an active listing but cannot be bought twice. If the account deletion or direct listing withdrawal API encounters the payment constraint, show a clear "resolve open order / Stripe account first" message, not a successful deletion. Security policies for cache, sessions and origin checks remain in the main Worker. External checkout/onboarding links are opened through explicit UI actions—never mark a sale paid from return URL.

## Server-only configuration

| Variable | Requirement |
|---|---|
| `PAYMENTS_ENABLED` | `true` enables *new* payments; unset or anything else disables new payments. A correctly configured but disabled endpoint can still reconcile already-existing payments. |
| `PAYMENTS_MODE` | `test` or `live`; use separately isolated database/environment/Stripe account for each. |
| `PAYMENTS_TEST_ISOLATED` | Must explicitly be `true` for test mode. This is an operator assertion that data is isolated, not a user/client parameter. Do **not** put a test Stripe key against real user inventory. |
| `STRIPE_SECRET_KEY` | Actual correct mode-specific secret key, from a private secret store. Never expose in frontend or commit. |
| `STRIPE_WEBHOOK_SECRET` | Endpoint signing secret for the exact mode/platform endpoint; keep separate from API key. |
| `PAYMENTS_PLATFORM_ACCOUNT_ID` | Exact `acct_...` of your registered DE Stripe Connect platform; independently verified with `GET /v1/account`. |
| `PAYMENTS_PUBLIC_ORIGIN` | Exact site HTTPS origin, no path/trailing slash. The app builds its success, cancel, account-return and account-refresh URLs from this only. |
| `PAYMENTS_COUNTRY` | `DE` only. Cross-border sellers and non-EUR checkout are intentionally unsupported. |
| `PAYMENTS_FEE_BPS` | Explicit integer 0..1000 (0–10%); fee is rounded down to integer cents from the complete listed purchase price. Seller fees, tax, shipping and disclosures must be approved and legally correct before use. |
| `PAYMENTS_ADDRESS_KEY` | Base64/base64url encoding of exactly 32 random bytes, independent of all other secrets. Addresses are AES-GCM encrypted with unique IV and associated order ID. Preserve this key securely; rotating or losing it with open orders prevents address retrieval. |

Configure these in the deployment's secret/settings service. A local environment must explicitly pass the server variables, not expose them as public build parameters. Never set `PAYMENTS_ENABLED=true` merely because a key exists. Configure Stripe Connect in Dashboard first; platform account, country and charging/payout readiness and connected seller capabilities are checked server-side. Connected account must be Stripe Express, DE, correct platform controller and onboarding attempt, charges/payouts enabled, card_payments/transfers active, details submitted and no outstanding currently/past due requirements. The single-use onboarding return URL indicates a return only, **not** account approval. Expired links can be regenerated after authentication; UI should prompt the seller to click onboarding again.

## Endpoint contract

Cookie-authenticated JSON routes (except status and Stripe webhook); use `Content-Type: application/json` for POST. All POSTs except shipping and webhook expect `{}`.

- GET `/api/payments/status`: `{enabled,reason,currency:'EUR',feeBps,mode}`. Enabled confirms configuration, **not live-provider verification**.
- GET `/api/payments/connect`: `{enabled,connected,ready,reason}`; refreshes status with Stripe (read-only).
- POST `/api/payments/connect/onboard`: `{url}` to Stripe-hosted Express onboarding, one seller/account/mode/platform. Explicit seller action required.
- POST `/api/payments/offers/:id/approve`: seller only, reserves exact existing pending sale request and active listing, returns `{order}`. Total listing price, quantity, card name, seller account, currency and platform fee are fixed. No payment attempted. Existing bidirectional block prevents a new approval.
- GET `/api/payments/orders`: only purchaser/seller reads their orders. `{orders:[order]}`.
- POST `/api/payments/orders/:id/checkout`: buyer only, returns `{url,order}` for official hosted Stripe Checkout. Fixed complete listed price EUR cents, card payment only, destination account, application fee, shipping-address country DE only, and adaptive pricing disabled. Note: 1 Stripe line unit represents the **whole listing quantity**, because the price input is total. No shipping costs added; seller must disclose included delivery/fee terms before listing. No user-provided amount, destination, URLs, idempotency key or mode.
- POST `/api/payments/orders/:id/cancel`: buyer or seller, before Checkout started or only after Stripe confirms session expired with no payment. If unknown/unverifiable, inventory stays reserved pending human review; no automatic refund.
- POST `/api/payments/orders/:id/ship` with `{tracking:string}`: seller only, after paid, checks current Stripe status again; records seller-reported tracking, not carrier verification, dispatch proof, tracking-link click or independent shipping.
- POST `/api/payments/orders/:id/receive`: buyer only after seller reports shipment; records buyer report and purges local shipping-address ciphertext (Stripe itself retains data per its obligations).
- POST `/api/payments/webhook`: raw Stripe platform-account body, signed Stripe-Signature, timestamp ±300s, HMAC SHA-256 over exact raw bytes and constant-time comparison. No cookie required. Register the platform payment events `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `charge.refunded`, and `charge.dispute.created`. Never use the connected-accounts webhook as the checkout authority.

`order` is `{id,offerId,listingId,buyer:{id,handle},seller:{id,handle},cardName,quantity,amountMinor,feeMinor,currency:'EUR',status,reason,tracking,createdAt,updatedAt,paidAt,mode,shippingAddress?,shippingAddressUnavailable?}`. Address only for order parties in paid/shipped state, decrypted with matching environment key. Status is reserved → checkout_open → paid → shipped → received; eligible unpaid orders may become cancelled and ambiguous/mismatched/downstream refund/dispute orders go to review_required. Do **not** describe paid as verified physical ownership or claim dispatch/delivery guarantee. Paid updates digital inventory atomically; physical fulfillment is a separate reported workflow. Archived seller items remain in history, buyer cost is total sale price divided by quantity, bought item is copied without private notes/photos. The system does not automatically transfer physical custody or grade authenticity.

## Security / operations

- Stripe-hosted onboarding and payment pages prevent collecting card/PAN/KYC information in BinderGlow. Stripe API/webhook secrets, Stripe session URLs and shipping addresses must never be logged. We persist only Stripe IDs, pseudonymous order parties, paid amount, seller fee, status, timestamps, encrypted shipping address and tracking.
- Seller onboarding attempts and Checkout creation have durable server-generated idempotency tokens. Stripe v1 idempotency is retained for at least 24h; ambiguous creates older than 23h **do not** retry as new, and never release inventory without reconciliation. Unknown checkout status cannot be assumed unpaid from a browser cancel or timeout. Explicitly cancel reserved (pre-session) orders or verified expired sessions.
- Database partial unique index and triggers make the reservation authoritative. Existing active listing/offer mutation and account deletion are blocked while an in-flight order exists. A newly inserted social block prevents *new* approval, while existing orders can settle. Paid inventory movement and accepted offer update occur in one DB batch/trigger and verified event ID is durably recorded; exact replay and equivalent subsequent notifications cannot duplicate the transfer. PaymentIntent and charge are fetched under the platform key and checked against amount, currency, mode, seller destination, fee, metadata, actual charge and absence of refunds/dispute. No browser redirect constitutes payment.
- State and mode mismatches, failed delivery, missing payment confirmations or unverified expired intents require manual operator reconciliation. Configure Stripe Dashboard alerts/logs, webhook retries, reconciliation and staffed support. Compare order/payment IDs against Stripe using the official API. Never override an order to paid through an administrative SQL edit based on user input/screenshot. A signed charge refund/dispute can mark review_required; no automatic refunds, disputes resolution, escalation queue, reverse transfers, chargeback recoveries or inventory reversal are implemented. Keep human support operational before live transactions. Open payments must be resolved before deletion. Connected seller-account deletion requires manual operator reconciliation of external Stripe account and lawful data retention/disconnection; do not pretend deletion succeeded while a Stripe account is unresolved. The order ledger persists financial history independently of cascading account deletion. Data retention/anonymization and legal erasure procedures remain to be established; local shipping address is purged upon receipt, retained only while required in open/review orders. Track access and key handling.
- Destination charges transfer funds to sellers without escrow; Stripe charges the platform for its processing fees, refunds and chargebacks. Actual payout timing/eligibility remains Stripe-controlled. Never advertise guaranteed seller payout, buyer protection or escrow. No automated tax, shipping-rate API, regulated financial services advice, cross-border support or verification of actual delivery. Platform merchant-of-record/settlement merchant responsibilities, fee disclosures, taxes/VAT, DE/EU consumer withdrawal/refund rights, KYC/AML, GDPR retention/access/deletion, restricted items, address processing and dispute support must be assessed by qualified professionals and approved before live launch. Stripe Checkout doesn't guarantee legal compliance.

## Verification performed (test-only)

- Node syntax check passed.
- Applied migration with original schema + social migration to in-memory SQLite, not production database.
- Test-only mock HTTP transport injected via server env `stripeFetcher`, available only in explicitly isolated test config. The test did not touch Stripe or use real credentials.
- Disabled configuration rejected onboarding without outbound request; mocked Express onboarding/account readiness, seller/buyer authorization, precise total cents and fee, bidirectional social block, competing reservation rejection, direct listing/offer/account mutation guards, same checkout reuse/idempotency and unauthorized input rejection passed.
- Invalid and stale HMAC rejected; unpaid event did not transfer inventory. Mocked signed and Stripe-retrieved paid session/PI/charge drove actual atomic SQLite seller decrement, buyer insertion, accepted offer and competing request decline; exact and distinct equivalent replays did not duplicate inventory.
- Party-only order visibility, encrypted address at rest, authorized shipment/receipt, address purge, refund review (no reversal), pre-checkout cancellation and verified expiry cancel passed.

**Still unverified:** live API behavior, Stripe sandbox e2e with real Stripe test credentials + actual platform configuration, Connect account eligibility, D1 production deployment/migrations, webhook replay/retry under real Cloudflare deployment, cross-environment secrets/PII retention, monitoring, legal review and production payments. Test with actual Stripe sandbox and Stripe CLI before enabling. The real payment provider is not active merely because this module exists.

## Official documentation

- [Destination charges with hosted Checkout](https://docs.stripe.com/connect/destination-charges.md?platform=web&ui=stripe-hosted)
- [Create a connected account](https://docs.stripe.com/api/accounts/create)
- [Create an account link](https://docs.stripe.com/api/account_links/create)
- [Checkout session creation](https://docs.stripe.com/api/checkout/sessions/create) / [object](https://docs.stripe.com/api/checkout/sessions/object)
- [Webhook endpoint management and signing](https://docs.stripe.com/events/manage-webhook-endpoints)
- [Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment)
- [Idempotency and retention](https://docs.stripe.com/api/idempotent_requests)
- [Currency minimum charges](https://docs.stripe.com/currencies)
