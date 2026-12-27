# RecoverOS

**[Open the interactive demo](https://recoveros-eta.vercel.app/) · [System architecture](ARCHITECTURE.md) · [Discovery and scope](docs/discovery.md) · [Availability checks](https://github.com/BlackBeanEagles/RecoverOS/actions/workflows/availability.yml)**

RecoverOS helps a delivery operations team resolve failed attempts before a parcel returns to the seller. The agent asks the customer for missing details in English, Hindi, Hinglish or Tamil. The desk shows the customer’s instruction, the resulting action and the carrier evidence together. A confirmed slot counts as a scheduled attempt. Recovery credit requires later delivery evidence.

![RecoverOS command center with the sample queue and first-contact deadlines](docs/judging.png)

## Try it in two minutes

Open the [public dashboard](https://recoveros-eta.vercel.app/) in a fresh tab. No account, API key or installation is needed.

1. Select **Try a conversation →**. Shipment **DEMO-1001** starts with a missed delivery. The message composer acts as the customer.
2. Enter **tomorrow evening**. If tomorrow is Sunday, use **day after tomorrow evening**. Review the proposed date and slot before sending **Yes**. Open **Ledger** to inspect the simulated action.
3. Choose **Reset demo** and reopen the conversation. Select **Take over**, try an operator reply, then **Resume AI**. Send **STOP** as the customer and check that the conversation closes.
4. Explore **NDR queue**, **Address review** and **Brand policies**. A fresh demo contains 20 generated shipments, including 12 with opening messages. Clearing the demo discards that tab’s case history.

The demo runs the application’s real conversation and policy code. It uses fictional shipments, format-only PIN checks and simulated transport writes. Use fictional details only. The operator workspace, private customer links and sandbox credentials stay separate.

## Verify a sandbox write

Automated evaluators can call both [evaluation endpoints](#api) directly at **https://recoveros-eta.vercel.app** without a RecoverOS login. Use a sandbox key for the tenant that owns the AWB. Keep it out of issue reports, screenshots and URLs.

For a repeatable check, clone this repository, install Node 24.11 or later in the 24.x series and run the following commands. The script creates a disposable tenant and shipment, verifies the two JSON contracts, checks for an early write, confirms twice, counts exactly one scheduled attempt, sends STOP and checks for silence.

```sh
npm ci
node submission-smoke.mjs https://recoveros-eta.vercel.app
```

The external sandbox can return 429 or 5xx errors. A failure creating a test tenant can occur before the application receives a request. Inspect the TMS timeline before retrying a booking.

## How the system fits together

| Layer | Responsibility | Source |
|---|---|---|
| Operator desk | Prioritize by deadline and risk, inspect evidence, take over chat | [React dashboard](app/page.tsx), [triage](app/triage.tsx) |
| Decision logic | Interpret messages, validate details, require consent and apply brand policy | [Agent](agent.ts), [MiniLM](semantic.ts), [policies](policies.ts) |
| Recovery workflow | Ingest events, coordinate turns, send reminders, reconcile uncertain writes | [Workflow](workflow.ts), [TMS client](tms.ts) |
| Persistence | Maintain SQLite state and versioned private Blob snapshots | [Database](db.ts), [Vercel adapter](cloud.ts) |
| Public demo | Run the same desk on isolated per-tab state | [Demo adapter](judge.ts), [browser client](app/deskFetch.ts) |

## Testing and availability

- `npm test` runs regression, policy, failure-injection, demo isolation and storage tests. `npm run check` checks TypeScript.
- `npm run evaluate` needs the authorized pilot files. [Sample evaluation](docs/evaluation-submission.json) and [fixture replay](docs/workflow-submission.json) record separate measurements. The replay verified 224 simulated writes across 300 conversations with zero duplicate writes. This is offline evidence only.
- `node guest-browser-test.mjs https://recoveros-eta.vercel.app` exercises the public flow in a fresh Chrome session. Install Chrome locally first.
- GitHub Actions checks the deployed page, demo API and sample conversation hourly through **31 January 2027 UTC**. A failed check appears in the linked run history. Hosting, quota and third-party availability remain external dependencies.

## Run locally
Use Node 24.11+ and npm. The prepared Windows copy includes the dataset and a local environment file. Double-click **Start RecoverOS.cmd** or run the commands below from the project directory.

```sh
npm ci
npm run build
npm start
```

Open [the operations desk](http://127.0.0.1:3210). A fresh clone excludes the private pilot archive. Extract the authorized pack into data/ so ndr_events.jsonl and sample_conversations.jsonl are directly inside it. Restart to import. The console can also start empty with only the sandbox configured.

Copy .env.example to .env.local on a fresh clone. Keep this file local. Generate APP_SECRET with the command in the example. Do not replace it after ingesting tenants. Set TMS_API_KEY to a dedicated key obtained from POST /v1/sandbox/tenants with a JSON name at the [sandbox](https://d2fx6o52qv8n2b.cloudfront.net/).

| Variable | Purpose |
| --- | --- |
| APP_SECRET | At least 32 random characters. Encrypts stored tenant keys. |
| TMS_API_KEY | Operations tenant. Other evaluation keys are isolated. |
| ENABLE_EVAL | Set to 1 to expose the required test routes. |
| POLL | Set to 1 for background page scans in the persistent Node process. The hosted worker runs on Vercel Schedules every 15 minutes with Hobby jitter. |
| SEMANTIC_AI | Set to 1 to use the embedded multilingual encoder. Prepare the weights with npm run prepare:ai before local use. |
| LOCAL_MODEL | Optional Ollama model on loopback port 11434. Tested locally with gemma3:4b. Start Ollama first. Rules remain available if the model is absent. |
| WEBHOOK_SECRET | Random path segment for POST /hooks/{secret}. Register an HTTPS URL at /v1/webhooks. Requires an AWB in the body, data or payload. Confirm the sender's envelope when deploying. |
| OPS_PASSWORD | Basic authentication for user ops. Required outside loopback. Use TLS. |
| HOST_BIND, PORT | Defaults to 127.0.0.1 and 3210. |
| CRON_SECRET | Bearer token for /api/tick on a trusted scheduler. |
| TICK_ON_WRITE | Optional serverless job processing during writes. |

## Private operator walkthrough

Authorized operators use [the protected desk](https://recoveros-eta.vercel.app/api/unlock). This section also applies to a local pilot installation. The public demo above needs no operator login.

1. Open Command center. Filter by date and inspect the priority table. Compare failure reasons in Performance. The historic sample naturally shows overdue uncontacted cases.
2. Select a row, start the conversation, and open **Customer chat** in a separate browser. This link is a private capability. Share it only with the intended participant.
3. Request a valid morning or evening date, correct the slot, then confirm. On the pilot source this only simulates the outcome. On the TMS source it submits a real sandbox write. Try a Sunday to see the policy block.
4. In Address intelligence, give a house number, street, landmark and short PIN. Correct the PIN. The sandbox checks serviceability. The original city is retained. Confirm only after reviewing the details.
5. Use Take over, choose Operator reply or Correct proposal, then resume automation. In Decision ledger explain a wrong slot by checking the customer turn, proposal, confirmation and write sequence. Pause further changes, check the courier state, seek renewed consent and escalate any conflict.
6. Switch to TMS sandbox. Integration health can load the next page. This posts opening messages to the built-in channel. No phone messages are sent. Try STOP on a disposable sandbox case and inspect its ledger.
7. Record an expense on a case. Compare verified delivery with verified write-back, then adjust incremental share in economics. Policy simulator is hypothetical. Copilot runs bounded read-only analytics queries.

## API
POST JSON with Content-Type application/json. Only the evaluation routes accept an external sandbox key. Chat requires a conversation capability. Operator actions require authorization. Evaluation work finishes before the reply. An uncertain action stays in verification until reconciled.

| Route | Body | Response |
| --- | --- | --- |
| /api/eval/conversations | `{"awb":"...","tms_api_key":"..."}` | `{"conversation_id":"...","messages":[{"text":"..."}]}` |
| /api/eval/conversations/{id}/messages | `{"text":"..."}` | `{"messages":[{"text":"..."}]}` |
| /api/chat | id and optional text | Customer messages and status |
| /api/sync | {} | Next page |
| /api/brand | brand, enabled, rto, tone, actions, languages, reminder | Replaces brand policy |
| /api/experiment?source=pilot | name, brand, reason, strategy or id and status | Creates or updates a study |

GET /api/overview?source=pilot or live returns the operator cohort. GET /api/case?source=pilot&id=… returns context, messages, actions and timeline. POST the same URL with op and optional text for start, reply, take, resume, send, reject, propose, approve, refresh, close, review or cost. Review requires verdict, expected and reason.

## Engineering
Next.js static export, React, TypeScript, Tailwind, Radix and shadcn-style Button, Recharts, Node HTTP, SQLite WAL, Zod, embedded MiniLM inference and optional local Ollama. See [architecture](ARCHITECTURE.md), [discovery](docs/discovery.md), [testing](TESTING.md), and [Vercel deployment](DEPLOYMENT.md).

## Boundaries
This is a pilot. There is no outbound WhatsApp or voice subscription, public account management, carrier delivery guarantee or trained predictive model. Pilot PIN checks cover format only. Gold metrics use repeated supplied examples and a fixed Monday. No real operating costs, incremental outcomes or live success rates are inferred. The operations account is shared. Customer chat text and corrected addresses remain in the private database for operator review. Put access control, retention, load testing and a managed transactional database in place before real customer traffic.
