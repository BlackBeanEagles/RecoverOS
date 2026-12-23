# Delivery recovery pilot
## Decision and users
Dellivery’s 40-person desk uses spreadsheets and phone calls. Staff reach about 35% of customers, sometimes after the courier has marked a return. A customer needs a short way to fix a failed delivery. The courier needs one current instruction. The desk needs a deadline, evidence and takeover. Brands need a defensible cost per delivery saved.

About 18% of COD shipments fail on their first attempt. Some are later delivered. A return costs the brand about ₹150–200. The case for faster outreach depends on how many additional deliveries it produces after operating costs.

## Pilot scope
Ingest sandbox failures by webhook with a paginated polling fallback. Start a web conversation in the preferred language. Collect corrections, check six-digit PIN serviceability and confirm returns, address changes or eligible slots. Use only TMS payment links. Stop communication on opt-out. After silence send one reminder, then transfer to the desk. Route contradictory evidence and unsafe requests to review. Check shipment state after writes. Track delivery separately.

Exclude production WhatsApp, automated calling, refunds, discounts, unverified courier claims, predictive scoring and financial guarantees. The pilot assumes operators can provide customers with private chat access. Posting a message does not establish that someone read it.

## Four-week scorecard
Use mature, comparable cohorts by brand, failure reason and attempt. Freeze definitions before launch.

| Measure | Calculation and goal |
|---|---|
| First failure | First-attempt COD failures divided by COD first attempts. Needs the full shipment feed. |
| Timely contact | First web post within 30 minutes of failure divided by all cases whose deadlines passed. Track reply rate separately. |
| RTO | Final returns divided by eligible dispatched shipments in the pilot brands, subject to confirming the client’s baseline denominator. Target below 24% from 31%. |
| Reattempt success | Delivered after reattempt divided by mature reattempts. Target above 70%. A booking alone is insufficient. |
| Resolution | Median time from failure to documented closure, under two hours. Report outstanding ages alongside it. |
| Verified recovery | Unique delivered shipments following a verified recovery action divided by eligible failed shipments. Compare with a randomized holdout for incremental lift. |
| Economics | Complete operating spend divided by verified rescues. Aim below ₹10. Multiply incremental deliveries by applicable return cost and subtract spend for estimated net benefit. |

## Dependencies and rollout
The 2,000 sample failures lack dispatch denominators and final outcomes. The 300 labeled conversations are separate examples. Neither supplies a causal estimate. A webhook can drop, polling can run late and a successful write can lose its response. Require durable idempotency, read-back, a stable secret, private storage, serviceable PINs and final delivery evidence. Never send raw contact data to third-party models.

In week one compare contact delay, replies, wrong bookings, opt-outs, duplicate writes, unresolved age and cost capture by language and brand. Review disputes daily. Pause automation on duplicate bookings or suppression failures. Expand only after comparing mature treatment and control outcomes.
