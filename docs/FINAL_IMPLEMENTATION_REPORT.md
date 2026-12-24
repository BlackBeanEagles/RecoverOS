# RecoverOS · branch verification report

## Scope and baseline

Fetched main and feature/exception-workspace at 0a95be0. The authenticated production overview at baseline reported 2,001 live cases, MiniLM, polling and evaluation enabled. This configuration snapshot does not prove worker uptime. Production was left on main.

## Change log for feature/desk-v4

- 9d16afd added conservative language guards in agent.ts and regression.ts, evidence flags in server.ts, sequential measures in app/metrics.ts and shared displays in app/operations.tsx and app/triage.tsx. app/page.tsx and app/triage.css expose source filters, linked rows and on-demand evidence. app/research.tsx expands arm reporting. cloud.ts and cloud-test.mjs separate snapshots.
- 8c0fcb1 completed the expense drill, refreshed case notes on new messages and corrected chart units. db.ts and cloud.ts isolate branch transport settings. desk-test.mjs, exception-test.ts, cloud-test.mjs and package-vercel.mjs exercise navigation, reconciliation, disabled evaluation and private snapshot paths. Results are in evaluation-v4.json and workflow-v4.json.

## Progress and evidence

| Check | Result |
| --- | --- |
| Before edits | TypeScript, npm test, semantic checks, evaluation, workflow replay, Next production build, packaging and three Chrome suites passed |
| After implementation | Same checks passed. Local preview packaging also ran exception and cloud fixture tests |
| Labeled samples | 300/300 actions and intents, 279/279 language cases, 55/55 addresses, 97/97 date and slot pairs, zero unauthorized actions. Unchanged from baseline |
| Workflow replay | In-memory adapter, 224 verified writes, zero duplicates, 21 handoffs and 15 opt-outs. Lost responses injected on every fifth dialogue with a write |
| Additional safety | Negated slots, Hinglish day-after-tomorrow, contradictory instructions, conflict after a write, out-of-order delivery and missing consent tested |
| External sandbox | Local evaluation handler and fresh hosted tenant. Two confirmations produced one scheduled evening attempt. STOP persisted and a later message returned no replies |
| Chrome | All 16 navigation destinations, 390/768/1366/1440 px widths, paging, keyboard, cleared evidence after selection change, funnel drill, ledger filter, expense navigation and CSV download checked locally |
| Deployment | [First GitHub preview build](https://vercel.com/blackbeaneagles-projects/recoveros/9AuokM8RefirBA9aHQUohPcp4ZU5) succeeded. [Branch preview](https://recoveros-git-feature-desk-v4-blackbeaneagles-projects.vercel.app) redirected to Vercel SSO. Final deployment status is tracked on GitHub. No authenticated preview runtime claim |

## Interpretation and remaining work

The funnel uses case-level recorded milestones. A transport acknowledgement can precede a conflict. Only a verified recovery change followed by delivery counts toward the rescue KPI. The strict funnel can exclude recoveries with missing historical conversation evidence. Response rate uses all failures. Expenses are manual entries and coverage measures presence, not accounting completeness. The trend groups current verification workload by failure date, not by error occurrence.

Public samples are regression evidence only. New guard rules cover selected phrases, not all multilingual negations. No live voice, carrier call recording, real WhatsApp dispatch, invoice feed or causal savings estimate was added. The operator identity is shared. Cross-case bulk writes remain intentionally unavailable. A private snapshot serializes writers and requires a managed database and worker queue for higher concurrency. Validate preview credentials, populate an isolated tenant and run authenticated smoke tests before considering promotion. Measure read-back conflicts, time to contact, opt-outs and eventual delivery against a mature control group in week one.

---

# Historical implementation and verification

Baseline 3dc5280. Branch feature/exception-workspace. The application revision 028fcbf passed the [Vercel preview build](https://vercel.com/blackbeaneagles-projects/recoveros/D239LP8Y56DV6NDE6JD7o3oSAkYy) through the GitHub integration. This link opens the deployment record. Private preview runtime access requires project authentication. Local verification used the same source and a new database. The stable [production desk](https://recoveros-eta.vercel.app/api/unlock) is built from main. Verify the revision in Integration health and the deployment status on GitHub.

## Delivery
- app/triage.tsx and app/triage.css give the queue most of the desktop canvas. Six measures share a single summary band. All three SLA groups remain visible. Click a row or use arrows to select it, then Enter to inspect. Narrow screens stack SLA and queue. The full queue retains all columns. Export CSV summarizes the filtered cohort and includes itemized operational records. Handle the export as confidential.
- app/page.tsx, app/operations.tsx, app/layout.tsx and app/metrics.ts connect filters, severity, linked evidence, case recommendations, selected date, revision, failures, rate limits and timing. Unassigned means the Ops pool. Operator is still a shared identity. The selected case shows the last recorded shipment state. A customer dispute is a reason to investigate.
- app/research.tsx shows seven-day assignment maturity and observed delivery yield. A case without outcome evidence stays unresolved in this measure. Metric denominators include every eligible assignment aged seven days. Other study measures cover all assignments. No statistical winner is inferred.
- db.ts, quality.ts, policies.ts, cloud.ts and server.ts connect reviews to an immutable message identifier, expected intent and ten error classes. The optional replay endpoint checks ownership and performs isolated interpretation of that message using current shipment attributes. The historical conversation stays private. No writes or serviceability calls occur during replay. Context-dependent comparisons need manual review.
- agent.ts, workflow.ts and tms.ts add common spelling corrections, negations, dispute variants, payment and reminder exposure timing, and HTTP date support for Retry-After. Both arms record exposure when their respective decision point is reached. Existing records may use the earlier start-based timestamp.
- The API and AI architecture are preserved. Cost per contact and two-way chat now require expense entries for every case. An entry cannot establish that all cost categories were captured. The avoided return calculation is a scenario.

## Verification
| Check | Baseline | Application revision |
|---|---|---|
| TypeScript, production webpack export and private Vercel bundle | Pass | Pass |
| npm test, including simulated persistence of 2,000 events | Pass | Pass, extended with exception-test.ts |
| MiniLM examples | Pass | Pass |
| Labeled actions and language | 300/300 and 279/279 | 300/300 and 279/279 |
| Address and slot fields | 55/55 and 97/97 | 55/55 and 97/97 |
| Replay transport | 224 verified, zero duplicates, 15 stops | 224 verified, zero duplicates, 15 stops |
| Browser and operations tests | Pass | Pass, including review replay |
| desk-test.mjs | New | Pass at 390, 768, 1366 and 1440 px |
| GitHub preview | Existing production baseline | Build passed. Protected runtime checks tracked separately. |

The first throttle test incorrectly expected a thrown 429. The client retries and succeeds after the server delay. Removed a redundant wait and asserted the elapsed time and retry count. A JSX syntax error and a test selector matching two headings were fixed before the final build. The isolated exception fixture checks two simultaneous confirmations, a lost acknowledgement, one booking, subsequent monitoring, then a synthetic delivery. No delivery is injected into live data. Existing labels and reports are preserved. See [current run](evaluation-ops.json) and [workflow](workflow-ops.json).

## Remaining limits
No real WhatsApp, voice, call recording, geofence, individual account roster, or carrier ranking. The pack lacks carrier IDs and dispatch denominators. No automatic skills-based operator routing. Unknown language needs confirmation. The public evaluation switch should be disabled outside testing. Webhook path and chat capabilities require protection. Add access expiry, audit identities, retention, distributed rate enforcement and durable transactional storage before scaling beyond this pilot. Follow-up timing depends on scheduler availability. Heuristic redaction and single-turn regression replay need human oversight. See [assessment](FINAL_PROJECT_HANDOVER.md), [profile](PILOT_PROFILE.md), [architecture](../ARCHITECTURE.md) and [walkthrough](walkthrough.md).
