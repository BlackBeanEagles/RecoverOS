# Architecture
Browser → Next.js static export → same-origin Node 24 TypeScript server → SQLite WAL → Dellivery sandbox.
A single process owns keyed locks and a periodic job runner. Persist conversations independently of the UI. A deterministic state machine accepts structured suggestions and enforces consent, date, PIN and suppression checks. Chat delivery means a message posted in the web channel. Pilot replay is isolated from external writes. Sandbox confirmation requires matching shipment evidence. Delivery requires a subsequent delivered status. Preserve tenant separation and mask external model inputs. Deploy one replica on durable disk behind TLS.

## System
```mermaid
flowchart LR
 T[Dellivery sandbox] -->|Webhook| W[Authenticated intake]
 S[Vercel schedule] -->|Poll and reconcile| W
 W --> B[Node handler]
 C[Capability chat] <--> B
 O[Authenticated operator desk] <--> B
 B <--> DB[SQLite snapshot in private Blob]
 B --> R[Language rules and MiniLM]
 R --> P[Policy and consent checks]
 P -->|Stable action key| T
 T -->|Read-back and status| B
```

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
- The desk reports cases by failed attempt date in IST. Only the shipments tile deduplicates AWBs. The funnel requires every prior stage. The headline recovery measure requires delivery after a verified recovery action. SLA includes cases contacted or already due. The command center averages elapsed time from ingestion to closure. Performance also reports the median from failure. Per-rescue cost requires an entry on every case. An entry alone cannot establish complete category capture.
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
