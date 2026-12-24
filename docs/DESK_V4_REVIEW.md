# Exception desk v4 review before submission changes

## A–C · Fetched revisions
The public repository was created 2026-12-22 20:21 UTC. The brief unlock timestamp needs organizer evidence. main, feature/exception-workspace and the supplied baseline all equal 0a95be054feeb155680cc18c82db83147e670202. The clean feature/desk-v4 head is 71fc70f82143514c5218d5756a97aceb010438a3. The three additional commits are 9d16afd, 8c0fcb1 and 71fc70f. Only docs/evaluation-v4.json and docs/workflow-v4.json were added. No deletions.

## D–H · Diff and risk
| Files modified | Evidence and risk |
|---|---|
| app/triage.tsx, app/triage.css, app/page.tsx | Workbench paging, QuickEvidence with abort, CSV, ledger actor and expense links. desk-test.mjs exercises paging and keyboard. Expense presence can overstate completeness. |
| app/metrics.ts, app/operations.tsx, app/research.tsx | progression, delivery time guard, conflict trend and arm spend. exception-test.ts checks ordering. Case flags can combine unrelated actions. |
| agent.ts, regression.ts | decide rejects selected contradictory phrases. Test unseen ambiguous timing and explicit refusal. |
| db.ts, cloud.ts, package-vercel.mjs | Preview transport and Blob isolation with preview fixture checks. No schema migration. Fresh preview has no pilot pack or automatic live key. |
| server.ts | Additional overview and expense evidence. No changes to evaluation requests or responses. |
| cloud-test.mjs, desk-test.mjs, exception-test.ts | Added source isolation, navigation and conflicting read-back tests. |
| docs/FINAL_PROJECT_HANDOVER.md, docs/FINAL_IMPLEMENTATION_REPORT.md | Historical reports distinguish build and runtime. |

## I–M · Decision
Vercel C6Ev4qtH257QdMGo7F5SVxkVGMyS displayed Ready and 71fc70f. The authenticated browser displayed a request failure and stalled shipment load. Baseline npm run check and npm test passed including 2,000 rows through simulated private storage. Prior replay and browser reports are historical. Recheck deployed POST contracts, actual persistence, chat suppression, duplicate submissions and browser workflows. Prioritize isolated environment provisioning, failure recovery, consent and truthful cost reporting. Retain the Next export, Node handler, SQLite snapshot, MiniLM, policy logic, customer web chat, queue and experiments. Never promote a branch by changing main during this audit.
