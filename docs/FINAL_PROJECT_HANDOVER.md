# RecoverOS submission · operator and evaluator guide

Branch submission starts at feature/desk-v4 (71fc70f). See DESK_V4_REVIEW.md for the audit. Production remains independent. The protected [candidate](https://recoveros-git-submission-blackbeaneagles-projects.vercel.app/api/unlock) uses its own private Blob connection, sandbox and operator credentials. A deployment has its own snapshot. Redeploying starts a new workspace. Use the TMS sandbox selector and Sync next page. Pilot rows are local only on this candidate. The preview has manual sync and no scheduled worker.

The React console and web chat call server.ts. workflow.ts validates consent and policy, tms.ts reads back changes, and cloud.ts serializes private snapshots. Preview Basic authentication at /api/unlock issues a host-only, secure, HTTP-only session for 30 minutes. Use the shared ops account via a private credential channel. Keep storage/ and exports private. No migration is required.

## Independent checks

1. Use a fresh sandbox tenant. From Node 24 run `node submission-smoke.mjs https://recoveros-eta.vercel.app` for the public production routes. This mutates one new disposable shipment. Production is the older baseline. For an authorized protected deployment use its URL with QA_ORIGIN set to that exact origin and PREVIEW_ACCESS supplied through the project's approved automation mechanism.
2. POST /api/eval/conversations with JSON {"awb":"<shipment>","tms_api_key":"<sandbox key>"}. Expect {"conversation_id":"<id>","messages":[{"text":"..."}]}. POST /api/eval/conversations/{id}/messages with {"text":"<eligible YYYY-MM-DD> evening"}. Expect {"messages":[{"text":"..."}]}. Check the TMS before confirming. No change should be present.
3. Send Yes twice. Read /v1/shipments/{awb} using the tenant's bearer key and count REATTEMPT_SCHEDULED events. Expect exactly one. If Verification persists, inspect the action history before reconciliation. Never promise delivery. Send STOP, confirm opted_out and expect an empty messages array on a later hello.
4. For the protected browser test, /submission-check accepts a private local JSON file with origin, password, disposable set to true, a fresh sandbox awb, tms_api_key matching the preview tenant and an eligible date. Never reuse a completed test shipment. Never attach the file to a report.

## 18-minute walkthrough

| Minutes | Demonstration |
|---|---|
| 0–2 | Explain the 40-person manual desk, 35% reach and ₹150–200 return cost. State the pilot targets and missing dispatch denominator. |
| 2–4 | Open Command center, compare overdue, due soon and late posts. Inspect risk factors, owner and first-contact time. |
| 4–7 | Choose a fresh sandbox NDR, open the customer link, request an eligible evening in Hinglish and check the proposal before confirming. |
| 7–10 | Confirm twice, show the ledger and TMS timeline, and distinguish monitoring from delivery. Show a rejected PIN using a separate address case. |
| 10–12 | Take over a disposable chat, verify AI silence, resume and demonstrate STOP. |
| 12–14 | Role-play a wrong slot. Pause further writes, compare message, consent, action and read-back. Escalate conflicting evidence, record the error and request fresh consent before correction. |
| 14–16 | Show AI review, isolated replay and seven-day cohorts. Unresolved cases remain in the denominator. |
| 16–18 | Show itemized expenses and hypothetical savings. In week one monitor late contact, wrong slots, duplicates, suppression, opt-outs and mature delivery by language and brand. Stop automation on duplicate bookings or suppression failures. |

---

# RecoverOS · operator workspace handover

## Current branch and architecture

The starting point was clean GitHub main 0a95be0. The release commit published reports and a pilot profile. The main implementation is in 028fcbf and db7856a. The feature/desk-v4 branch adds 9d16afd and 8c0fcb1. No merge or production promotion is part of this handover.

The static Next.js client uses the same server routes locally and on Vercel. The Node handler controls authentication and tenant selection. Workflow decisions and confirmations lead to idempotent TMS operations, a read-back and separate delivery monitoring. SQLite stores the conversation, message and immutable shipment history. A conditional private Blob snapshot persists the small cloud workspace.

| Area | Preserved | Changed on this branch |
| --- | --- | --- |
| Command center and queue | KPI ribbon, three SLA buckets, detailed filters, saved views, shortcuts | Ten-row paging, median correction, historical late contact drill, reply and consent inspection |
| Agent and customer chat | Four languages, rules and MiniLM, PIN check, reminders, STOP, takeover | Contradictory timing and withdrawn instructions invalidate confirmation. Bare return requests require confirmation |
| Evidence and AI quality | Case timeline, review targets, isolated replay, risk and address views | Ledger source filter and message IDs, on-demand evidence tied to the selected case |
| Analytics and economics | Daily trend, cost scenario, incomplete-cost guard | Seven linked stages shared with CSV, verification backlog trend, itemized costs linked to cases |
| Experiment lab | Assignment, exposure and mature seven-day cohorts | First contact delay, expense coverage and spend by arm |
| Administration | Policies, simulator, copilot, settings, integration health and eval hooks | Deployment-specific Blob path, preview-specific transport keys and disabled preview polling |

## Operating the branch

Open the [preview](https://recoveros-git-feature-desk-v4-blackbeaneagles-projects.vercel.app/api/unlock) with project access. A fresh preview requires separate OPS_PASSWORD and APP_SECRET plus private Blob access. It starts empty without a pilot import. Use PREVIEW_TMS_API_KEY for a separate sandbox and PREVIEW_WEBHOOK_SECRET for its optional hook. The normal project TMS key is ignored in preview. Use manual sync. Never copy a production snapshot for a demo.

In a populated workspace, choose a cohort, open a priority row and inspect reply and consent. Evidence opens the decision ledger. Filter by source before comparing the customer instruction to the transport read-back. A conflicting slot belongs in verification. Do not request a second write until reconciled. Check the late-contact bucket separately from active breaches. A web post measures attempted contact. It provides no proof the customer read the message.

## Historical assessment before the previous implementation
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
