# RecoverOS system architecture

[Interactive demo](https://recoveros-eta.vercel.app/) · [Quick start](README.md) · [Deployment](DEPLOYMENT.md)

The same React desk supports a public demonstration and a private operating team. The Node service chooses the data boundary before opening SQLite. Only the sandbox path may submit a carrier instruction. The evaluator can exercise that path independently of the visual demo.

## Runtime and trust boundaries

```mermaid
flowchart TB
    Browser["Browser · static Next.js export"] -->|Public root| Demo["POST /api/judge"]
    Demo <-->|Encrypted state per tab| Local["Temporary SQLite · synthetic pilot"]
    Browser -->|Operator authentication| API["Node 24 handler"]
    Customer["Customer chat link"] -->|Conversation capability| API
    Evaluator["Competition evaluator"] -->|Sandbox key then conversation ID| API
    Scheduler["Scheduled tick"] -->|Bearer token| API
    Carrier["Dellivery sandbox"] -->|Webhook| API
    API <-->|Lease and ETag| Store["Private Blob · compressed SQLite"]
    API --> Flow["Workflow and brand policy"]
    Demo --> Flow
    Flow <--> Agent["Language rules and MiniLM"]
    Flow --> Scope{"Shipment tenant"}
    Scope -->|Pilot| Sim["Record simulated action"]
    Scope -->|Sandbox with consent| Client["TMS client"]
    Client <-->|Stable key and shipment read-back| Carrier
```

| Entry point | State and authority |
|---|---|
| Public dashboard | The browser sends a bounded JSON request to [judge.ts](judge.ts). Only overview, case, brand, experiment, replay and interpretation are allowed. Requests always use the pilot tenant. |
| Evaluation API | The first call looks up an open NDR using the supplied key. Later messages use a random conversation identifier. Keep the identifier private. |
| Operator desk | HTTP Basic protects the configured operating tenant and pilot. Preview storage and keys are separate from production. |
| Local installation | A long-running Node process owns a SQLite file and a timer. Static assets come from the Next.js export. |
| Vercel deployment | The Node function restores a private snapshot for each operational request. A scheduler wakes the worker. No always-on application process is required. |

### Public session lifecycle

[deskFetch.ts](app/deskFetch.ts) serializes calls within the tab. The first overview creates fictional NDR events and starts 12 chats. Each request opens a temporary database with the live tenant disabled. The guest handler invokes the existing application routes with a fixed pilot scope, closes SQLite, compresses the file and encrypts it with AES-256-GCM using a separate derived key and fresh nonce. The browser keeps the opaque state in session storage. Invalid or oversized input is rejected. Temporary files are removed after the request.

Reset removes local state. A copied state token can replay a previous demo, so demo events are unsuitable for audit evidence. The demo does not schedule reminders, contact a carrier or update the private Blob. The availability workflow tests this path without credentials or sandbox bookings.

## Confirming a reattempt

```mermaid
sequenceDiagram
    participant C as Customer
    participant W as Workflow
    participant D as Case ledger
    participant T as Sandbox TMS
    C->>W: Request date and slot
    W->>D: Save validated proposal
    W-->>C: Ask for confirmation
    C->>W: Confirm
    W->>D: Record consent and stable action key
    W->>T: Submit reattempt
    W->>T: Read current shipment
    alt Date and slot match
        W->>D: Verified action, monitor delivery
        W-->>C: Confirm recorded schedule
    else Read unavailable or ambiguous
        W->>D: Mark for verification
        Note over W,T: Read before retry and reuse the original key
    else Conflicting evidence
        W->>D: Hold for operator review
    end
```

The hosted SQLite changes become durable on snapshot commit. A TMS write and a Blob commit are separate operations. A lost response or interrupted commit requires reconciliation. Only a subsequent delivery event can qualify as a verified recovery.

## Case data flow
```mermaid
flowchart TD
 A[Scoped NDR] --> B{Muted or closed?}
 B -->|Yes| C[Suppress]
 B -->|No| D[Brand check and eligible study assignment]
 D --> E[Web post or manual desk]
 E --> F{Reply}
 F -->|STOP| G[Persist opt-out and update TMS]
 F -->|Silence| H[Reminder or escalation]
 F -->|Dispute| I[Human review]
 F -->|Details| J[Validate and request consent]
 J --> K[Write and verify shipment]
 K -->|Mismatch| I
 K -->|Confirmed recovery action| L[Monitor]
 L -->|Delivered| M[Count recovery]
```

## Evidence and decision boundaries
```mermaid
flowchart LR
 subgraph Public
 Chat[Web chat capability]
 Eval[Flagged evaluation route]
 end
 subgraph Private
 Guard[Scope and ownership]
 Rules[Script and phrase rules]
 Hint[Local MiniLM hint]
 Confirm[Policy and consent]
 Queue[Stable write key]
 Read[Read shipment]
 Review[Operator evidence and replay]
 end
 Chat --> Guard
 Eval --> Guard
 Guard --> Rules
 Rules -->|Ambiguous| Hint
 Hint --> Confirm
 Rules --> Confirm
 Confirm -->|Authorized| Queue
 Queue --> TMS[Sandbox]
 TMS -->|Success or uncertainty| Read
 Read -->|Conflict| Review
 Read -->|Match| Monitor[Watch for delivery]
 Review -->|Read only| Rules
```

```mermaid
erDiagram
 tenants ||--o{ shipments : scopes
 shipments ||--o{ ndr_events : generates
 ndr_events ||--|| conversations : identifies
 conversations ||--o{ decisions : records
 conversations ||--o{ messages : contains
 conversations ||--o{ reviews : receives
 reviews ||--o| review_details : labels
 messages ||--o{ review_details : anchors
 conversations ||--o{ recovery_actions : queues
 recovery_actions ||--o{ action_attempts : reconciles
 conversations ||--o| exposures : joins
 experiments ||--o{ exposures : assigns
```

## Storage and trust boundaries
A tenant is indexed by a key digest. AES-256-GCM encrypts the key using a process secret, random IV and authentication tag. Only the configured operations tenant and isolated pilot rows are exposed through the console. The chat URL fragment contains a random conversation capability. Browser scripts submit that capability with a message to /api/chat. Operator actions require the desk account outside local mode. /api/eval is independently gated and uses the supplied tenant key.

- tenants → shipments (unique tenant and AWB) → ndr_events (tenant and NDR identifier) → conversations (one per event). Attempt timestamps drive SLA. Received, posted, replied and closed timestamps have distinct meanings.
- conversations → messages, conversation_states, human_assignments, recovery_metrics and shipment_timeline. Timeline triggers reject updates and deletions. audit_logs record desk commands. opt_outs suppress the shipment across events. No phone field is imported. Chat content is sensitive and stays on private storage.
- recovery_actions → action_attempts. Each action has a stable digest over event, operation and canonical application payload. Confirmed edits create a distinct payload. Maintenance jobs process bounded retries. integration_health stores method, response code and timing per tenant. background_jobs stores page cursors and check deadlines. brand_configs stores automatic outreach and return cost assumptions.

- brand_rules stores tone, permitted languages, actions and reminders. Each case can have one exposure. Experiments are scoped by tenant, with randomized assignment within brand and reason pairs. Assignment and first policy application are distinct timestamps. Paused and ended studies fall back to standard policy. Reviews append operator labels. Decisions store latency, language, interpretation source and review flags. Courier evidence can be missing on older imports.
- The desk reports cases by failed attempt date in IST. Only the shipments tile deduplicates AWBs. The funnel requires every prior stage. The headline recovery measure requires delivery after a verified recovery action. SLA includes cases contacted or already due. The command center averages elapsed time from ingestion to closure. Performance also reports the median from failure. Unit cost requires entries in all four expense categories for each case. The entries are operator estimates until reconciled with invoices.
- Threat boundary covers shared Basic auth over TLS, webhook knowledge of a secret path plus AWB re-fetch, and high-entropy chat links. Treat links and request paths as sensitive. The public evaluation start route is for controlled tests and accepts a sandbox key, with a fresh open-event lookup. Invalid route shapes are rejected before a Blob mutation. The rate budget is per tenant in SQLite. It is not a distributed ingress quota. Add edge throttling, individual roles, signed callbacks, log filtering, retention and rotation before a real deployment. Timed-out leases expire after 125 seconds. A concurrent revision prevents stale snapshot commits. The TMS remains authoritative after a crash.

## Transitions
New → Waiting after a web chat post. A customer reply enters Responded and then Action required. Structured extraction uses scripts and phrase rules, with an optional local Ollama fallback validated using Zod. The fallback sees masked digits and no shipment object. It cannot select URLs or execute tools. Confirmations bind to stored proposals. An explicit online payment request can request a prepaid link directly. STOP preempts the assistant and human takeover. A silent case receives at most one reminder then enters Human. Manual messages preserve context.

Executing → Verification on ambiguous transport results. An accepted shipment read-back moves a case to Monitoring or Returned. A matching delivered status moves the case to Delivered. The dashboard requires both Delivered and a verified action. Closed pilot simulations never increment verified rescue. No attempts are inferred from unlabelled records.

## Integration and failure handling
See README for HTTP contracts. Poll open events 50 at a time, respecting next_page. The webhook handler re-fetches the AWB from the configured tenant before ingesting. All calls share per-key request accounting for a rolling minute. Retry reads with jittered exponential backoff and honor Retry-After. For uncertain mutations read the shipment before another POST. Compare date and slot, address fields, payment mode, return status or suppression. Reuse the original Idempotency-Key. Stop for conflicts. Persist attempts before continuing. A worker checks pending records after restart.

The Vercel adapter changes persistence and scheduling. See DEPLOYMENT.md. Local locks coordinate one process only. Keep production replicas disabled until database-level serialization, access policies, per-user audit, retention and incident procedures are implemented.

## Hosted inference and schedules
[Multilingual MiniLM](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2) runs through ONNX Runtime Web in one server-side WASM thread. The build downloads a pinned, SHA-256 checked [quantized model](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2). prepare-ai.ts embeds curated support and analytics examples ahead of time. Requests run an encoder, mean pooling and cosine similarity. The two leading intent scores must clear absolute and margin thresholds. Similarity measures semantic proximity, not probability. Sparse or ambiguous inputs fall back to clarification or bounded keyword analytics. No remote model call uses customer text. A classifier result cannot authorize an action. The copilot maps intent to calculations over the active cohort.

The 15-minute scheduler uses optimistic snapshot commits. Concurrent operator updates invalidate the background write through the Blob revision check. Changes are picked up again on later scans. The worker checks existing reminders, retries and status updates on each wake. To conserve storage operations, unchanged scans save a checkpoint at most once per hour. Only web chat is enabled. View the history in Integration health and Vercel Schedules.
