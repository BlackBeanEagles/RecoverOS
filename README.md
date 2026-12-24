# RecoverOS
**From failed delivery to verified recovery.**

An operations workspace for the Dellivery NDR pilot. A failed attempt enters a priority queue. The customer can correct an address, choose a slot, request a prepaid link, confirm a return or opt out. Operators can take over, inspect the ledger and monitor verified writes until delivery.

[Open the hosted desk](https://recoveros-eta.vercel.app/api/unlock) · [Walkthrough](docs/walkthrough.md) · [Verification report](OVERNIGHT_FINAL_REPORT.md)

The hosted desk starts on the configured sandbox. To rehearse without sandbox writes, choose Pilot dataset. Search by AWB, city, reason or brand with Ctrl K. Open NDR queue for the full table and save filters in the current browser. Risk radar shows the factors behind each score. The experiment lab runs five strategies on new eligible cases. Brand policies are shared across pilot and sandbox. Use a local database for isolated policy testing.

[Current workspace assessment](docs/FINAL_PROJECT_HANDOVER.md) · [Pilot profile](docs/PILOT_PROFILE.md) · [Implementation and verification](docs/FINAL_IMPLEMENTATION_REPORT.md)

Select a priority row to inspect it. Use ↑ or ↓ to move between shipments and Enter to open one. The right panel separates late posts from uncontacted work. Export CSV downloads the current cohort. Treat its shipment references as private.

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

## Walkthrough
1. Open Command center. Filter by date and inspect the priority table. Compare failure reasons in Performance. The historic sample naturally shows overdue uncontacted cases.
2. Select a row, start the conversation, and open **Customer chat** in a separate browser. This link is a private capability. Share it only with the intended participant.
3. Request a valid morning or evening date, correct the slot, then confirm. On the pilot source this only simulates the outcome. On the TMS source it submits a real sandbox write. Try a Sunday to see the policy block.
4. In Address intelligence, give a house number, street, landmark and short PIN. Correct the PIN. The sandbox checks serviceability. The original city is retained. Confirm only after reviewing the details.
5. Use Take over, choose Operator reply or Correct proposal, then resume automation. In Decision ledger explain a wrong slot by checking the customer turn, proposal, confirmation and write sequence. Pause further changes, check the courier state, seek renewed consent and escalate any conflict.
6. Switch to TMS sandbox. Integration health can load the next page. This posts opening messages to the built-in channel. No phone messages are sent. Try STOP on a disposable sandbox case and inspect its ledger.
7. Record an expense on a case. Compare verified delivery with verified write-back, then adjust incremental share in economics. Policy simulator is hypothetical. Copilot runs bounded read-only analytics queries.

## API
POST JSON with Content-Type application/json. Evaluation work finishes before the reply. An uncertain action stays in verification until reconciled.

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
