# RecoverOS · assessment before implementation
Baseline 3dc5280 on main, verified against origin/main. Production operator overview returned 2,000 sandbox cases. These are separate from the 2,000 local pilot rows.

## A. What RecoverOS does
The desk links each failed attempt to a customer conversation, consent, a TMS operation and delivery monitoring. workflow.ts runs this sequence. app/metrics.ts requires a verified recovery action and Delivered for rescue credit.
## B. Original competition problem
docs/discovery.md describes the spreadsheet and phone workflow, first-attempt COD failure rate of about 18% and ₹150–200 return cost. Saving a return requires a change in the final outcome.
## C. Architecture
app/layout.tsx and app/page.tsx form the static Next client. server.ts owns HTTP routing, db.ts owns SQLite and cloud.ts wraps private Blob snapshots in a conditional commit. vercel.json builds the export and Node bundle from GitHub.
## D. Backend
db.ts ingest deduplicates by tenant and event. workflow.ts starts contact, handles takeover, reminders and suppression. server.ts scopes operator queries by source and protects the two evaluation routes with ENABLE_EVAL.
## E. Frontend
Home switches among the dashboard, table, chat, address review, ledger, human review, risk, quality, experiments, performance, economics, simulator, copilot, health, policies and settings. browser-test.mjs exercises the navigation. Customer chat lives separately in customer.html.
## F. AI
agent.ts uses phrase rules and structured fields, with semantic.ts providing MiniLM similarity hints on uncertain messages. The copilot reads cohort aggregates. A score from app/metrics.ts is a prioritization rule. Authorization belongs to workflow.ts.
## G. Data and evaluation
data/ndr_events.jsonl contains 2,000 distinct AWBs and event IDs. sample_conversations.jsonl contains 300 separate examples keyed by conversation ID without AWBs. evaluate.ts compares labels and full-replay.ts exercises a transport fixture. No dispatch denominator or future delivery feed is in the pilot pack.
## H. TMS
Webhook and polling call ingest. tms.ts reads paginated open events, budgets 30 calls per key and reconciles uncertain writes by reading shipment state before resubmission. The sandbox root confirms accepted slot names, today through day three IST excluding Sunday, and idempotency headers. workflow.ts refresh monitors delivered and returned states.
## I. Security
server.ts checks operator Basic authentication, origin and scoped chat access. cloud.ts checks privileged routes before persistence. db.ts encrypts tenant keys. Customer links are bearer capabilities. Shared desk identity, free-text redaction, retention and cross-instance rate enforcement remain risks.
## J. Baseline change
git show 3dc5280 identifies late-contact fallback, actual first-contact timestamps, singular labels and active PIN signal correction. policy-test.ts checks the correction. Preserve them.
## K–N. Feature inventory and gaps
| Feature | Existing state | Evidence | Problem | Proposed change |
|---|---|---|---|---|
| Command center | Partial | operations.tsx Dashboard | Late contacts hidden when deadlines are pending | Three permanent SLA views and percentile delays |
| Queue | Functional core | page.tsx and Views | Full detail requires navigation | Selection and keyboard inspection |
| Risk | Partial | metrics.ts factors | Generic handoff guidance | State-specific evidence and next step |
| Ledger | Partial | server.ts case and page.tsx | Disconnected historical evidence | Linked messages, missing proof and write status |
| Experiments | Partial | policies.ts and workflow.ts start | Exposure recorded at enrollment even for future reminders | Record at the decision point, track maturity |
| Quality | Partial | research.tsx Monitor | Unstructured review labels | Error classes and operator-curated tests |
| Economics | Partial | page.tsx tab 7 | Expense coverage can obscure partial totals | Separate assumptions from recorded amounts |
| TMS | Functional in fixtures | tms.ts and tests.ts | Rate-limit handling under lost acknowledgments needs testing | Exercise read-back and retry timing |
| Chat and safety | Functional core | agent.ts, workflow.ts and regression.ts | More dispute and negation variants needed | Extend independent tests |
| Carrier, voice, GPS | Unavailable | Pilot schema and sandbox root | No call or location feed, carrier IDs missing | Explicit absence and dispute review |
## O. Reference study
[SmartNDR](https://help.delhivery.com/docs/smartndr) separates evidence sources and outcomes. Show courier claims separately from customer replies. [project44](https://www.project44.com/platform/ecommerce/last-mile-resolution-and-insights/) connects exception handling with case timing. Prioritize blocked cases and withhold unsupported carrier rankings. [Linear](https://linear.app/docs/triage) supports keyboard triage. Use quick inspection with explicit write controls. [PostHog](https://posthog.com/docs/experiments/analyzing-results) distinguishes exposure counts and uncertainty. Preserve all assigned cases for the primary comparison. [Stripe](https://docs.stripe.com/reports/balance) links summaries with itemized evidence. Use aligned currency and cohort export. The Vercel dashboard requires authentication. [Vercel observability](https://vercel.com/docs/observability) informs separate route failures, status and timing.
## P. Protected components
Preserve both evaluation POST shapes, event uniqueness, tenant ownership, stable action IDs, STOP first, private snapshot revision checks, existing reports and labels, the classifier and deployment root. Keep desktop and mobile operator flows and web chat.
## Q. File plan and design
1. db.ts, server.ts, workflow.ts, policies.ts, agent.ts and tms.ts for additive evidence, exposure timing, reply safeguards and retry handling. Add isolated tests before presentation changes.
2. app/metrics.ts and app/operations.tsx for definitions, a navy summary band, dominant priority table and SLA rail. app/page.tsx for global controls and existing navigation. Add app/triage.tsx and app/triage.css for keyboard detail, evidence, narrow stacking and CSV reports. Preserve Recharts.
3. app/research.tsx for quality and study results. Reuse the existing economics and integration pages. Update tests, profile and delivery evidence in docs/FINAL_IMPLEMENTATION_REPORT.md.
## R. Change risks
Older snapshots need additive tables. Old treatment timestamps may lack decision evidence. Never derive a courier verdict from a text disagreement. Verify the selected shipment after refresh, keep destructive operations out of keyboard navigation, and test unchanged APIs and persistence before promotion.
