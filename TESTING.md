# Verification guide
Use Node 24.11+ from the repository root.

| Command | Coverage |
| --- | --- |
| npm run check | TypeScript validation |
| npm test | Policy, script switches, PIN correction, empty turns, contradictory instructions, abuse, STOP, repeated messages, Sunday and date window, concurrent actions, duplicate ingest, immutable timeline, restart, limiter and uncertain write reconciliation |
| node evaluate.ts | Compares normalized intent, action, language and structured fields against the original gold file. Writes evaluation.json. |
| node full-replay.ts | Drives conversations through an isolated in-memory database and a fixture transport, including dropped responses, 429, 500, reminders and suppression. Writes workflow-evaluation.json. |
| node cloud-test.mjs | Simulates private object storage and proves snapshot persistence across requests. |
| npm run build | Builds the static Next client and checks types. |
| node browser-test.mjs | Requires Chrome, a running server and untouched pilot cases. Visits each view in a new context, sends a message, takes over, resumes and checks customer STOP and mobile width. Modifies pilot records. |

## Interpretation
The supplied 300 conversations are development examples. Both replay scripts freeze Monday in IST to keep relative slots comparable, assume the recorded city, start with the provided language and use a PIN fixture. No incomplete day is reinterpreted as a successful live booking. The small set of repeated templates limits generalization. Intent accuracy uses the expected action as a proxy. Language compares the resulting locale with the supplied preference. Silence has no language score. The policy replay ends at the first action. The workflow replay runs all turns including confirmations and checks for extra writes. Costs are unavailable without expense entries.

During development the live sandbox was exercised with a dedicated tenant. Checked pagination, PIN serviceability, address update, reschedule, opt-out, return and prepaid read-back. A later real delivery, external webhook delivery, provider billing and customer reach remain unverified. For a live smoke test create a disposable NDR under /v1/sandbox/ndr, POST its AWB and key to the evaluation start route, supply the requested fields and confirm. Compare GET /v1/shipments/{awb} before and after repeating confirmation. Never replay against a real customer tenant.

Run npm run prepare:ai then node semantic-test.ts to exercise the quantized multilingual encoder for operator analytics, payment, address and human handoff. Test batch contact creation and rollback with npm test.
