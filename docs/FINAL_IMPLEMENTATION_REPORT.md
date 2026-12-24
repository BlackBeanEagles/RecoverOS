# RecoverOS implementation and verification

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
