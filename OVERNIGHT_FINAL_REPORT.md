# RecoverOS delivery report
## A · Audit
Baseline main and origin/main were clean at 23c34c8. Reviewed client brief, transcript, live sandbox documentation, data schema, both UI references, deployment, transport, workflow, evaluation, persistence and desk components. See docs/implementation-plan.md for file ownership.

Confirmed issues include stale PIN reuse, ambiguous cancellation handling, missing brand gates, a misleading timestamp column, partial cost totals, disconnected message and timeline evidence, and no tracked experiment assignments. The existing 15-minute scheduler has jitter. Existing gold and workflow reports are development evidence only.

## B · Conversation safety
The independent regression sequence covers retracted PINs, corrected dates, changing one's mind, Tamil preference, contradictory requests, duplicate confirmation and payment negation. An early retraction pattern incorrectly stripped addresses on seven short-PIN cases (293/300). Narrowing it restored 300/300 decisions, 55/55 addresses and 97/97 slots on the original development examples. The fixture workflow returned 224/224 verified writes, zero duplicates and 15 enforced opt-outs. These are offline checks. Original reports are unchanged. New files use the -current suffix.

## C · Policy and evidence
Added additive tables for courier evidence, reviews, decision timing, scoped experiments, exposure and brand policy. Assignment uses randomized pairs per brand and reason. Brand restrictions apply at first contact, proposal and approval. The policy fixture passed, including STOP during handoff and a disputed delivery attempt. The cloud snapshot fixture restored 2,000 records. Historical cases have no retroactively invented model timings or assignments.

## D–I · Desk and workflow
- app/layout.tsx, app/page.tsx, public/mark.svg, app/operations.tsx and app/operations.css implement the responsive shell, global search, dates, live source selection, SLA queue, full table, saved views, KPI drill-downs, funnel, daily trends and linked findings. The hosted default is sandbox. Local starts in Pilot.
- app/metrics.ts centralizes risk factors, segments, verified recovery and cohort measurements. The dashboard counts NDR events except the distinct AWB tile. Unreported costs remain unknown. Simulated, accepted and delivered outcomes are distinct.
- app/research.tsx provides risk and quality lists, policy forms, paired study creation and controls. Case review links expected behaviour to message and outcome evidence. Review fields are operator labels. The latest decision powers the monitor. The score is a priority rule. Experiment comparisons are descriptive.
- db.ts, policies.ts, workflow.ts, server.ts and cloud.ts persist policies and decisions, connect new chat events by message ID, route disputes to humans, protect suppressed shipments and reject unknown webhook paths before lease acquisition. Evaluation starts re-read the open event from the supplied tenant. Prior messages remain accessible in chat even without ledger links.
- agent.ts, regression.ts, policy-test.ts, tests.ts (unchanged), cloud-test.mjs, browser-test.mjs, operations-test.mjs, package.json, evaluate.ts and full-replay.ts cover the test paths below. README.md, docs/discovery.md, docs/implementation-plan.md, docs/walkthrough.md, ARCHITECTURE.md, DEPLOYMENT.md and TESTING.md document scope, data flow, verification and rollout.

## J · Verification
| Check | Outcome |
|---|---|
| Node workflow, independent regression and policy tests | Passed, including concurrent ownership, restart, immutable ledger, opt-out, correction, time window, retry and paired assignment. |
| Cloud fixture | Passed with 2,000 pilot events, authentication, tenant/source boundary, invalid callback, read-only history, masked phone/email and review persistence. |
| Semantic test | Passed multilingual MiniLM examples. This is a small capability check. |
| evaluate.ts and full-replay.ts | 300/300 action matches, 279/279 language comparisons, no unauthorized writes. 224 fixture writes verified, 21 handovers, 15 stops. See evaluation-current.json and workflow-current.json. |
| TypeScript, Next production webpack export and private esbuild bundle | Passed after restoring a removed button import caught by TypeScript. Node 24 reports its SQLite experimental warning. |
| Desktop Chrome and mobile | A send during refresh exposed a disabled submit race. Added a busy input guard, case identity check and readiness wait. Checked chat, takeover, resume, STOP, SLA drill, saved filters, experiment lifecycle, brand policy, review persistence and ledger drill. Inspected 390, 1366 and 1440 px layouts. |
| Sandbox callback | Registered against the stable alias. A fresh synthetic NDR appeared once with contact in about four seconds and the last poll checkpoint predated the test. |

## K · Deployment and limits
The GitHub integration deployed main at 4de9015 to production from source git. Confirmed the matching SHA on the production alias. The hosted operator endpoint returned the existing 1,999 cases before the final test. MiniLM identified an SLA query. A fresh webhook created one contacted case before evaluation startup. Both required routes returned HTTP 200, repeated confirmation produced one scheduled attempt in the sandbox, and STOP persisted and suppressed the next message. A scheduled run also reported success. Live inspection prompted a follow-up display change to show recent late contacts and their actual timestamps when no first contacts are pending within ten minutes. Also corrected the monitor to clear active PIN risk once a corrected PIN validates. The historical rejection stays in the timeline and the evaluation evidence. A new policy fixture checks both states. Keep secrets, test screenshots, raw data, model weights and private snapshots outside Git. See docs/walkthrough.md for an 18-minute demonstration and incident response.

The pilot provides web chat. It does not deliver outbound WhatsApp or voice calls. Posting does not prove customer reach. No claim of real delivery uplift, hidden test accuracy, complete cost capture or statistical significance is justified. Historical data can lack courier remarks and telemetry. Pilot PINs are format-checked, sandbox PINs are serviceability-checked. The scheduler can run late. A single shared desk identity, capability links, heuristic redaction, no independent edge quota, serialized private snapshots and limited monitoring throughput require further work before production customer traffic.
