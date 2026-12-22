# Architecture
Browser → Next.js static export → same-origin Node 24 TypeScript server → SQLite WAL → Dellivery sandbox.
A single process owns keyed locks and a periodic job runner. Persist conversations independently of the UI. A deterministic state machine accepts structured suggestions and enforces consent, date, PIN and suppression checks. Chat delivery means a message posted in the web channel. Pilot replay is isolated from external writes. Sandbox confirmation requires matching shipment evidence. Delivery requires a subsequent delivered status. Preserve tenant separation and mask external model inputs. Deploy one replica on durable disk behind TLS.

## Storage and trust boundaries
A tenant is indexed by a key digest. AES-256-GCM encrypts the key using a process secret, random IV and authentication tag. Only the configured operations tenant and isolated pilot rows are exposed through the console. The chat URL fragment contains a random conversation capability. Browser scripts submit that capability with a message to /api/chat. Operator actions require the desk account outside local mode. /api/eval is independently gated and uses the supplied tenant key.

- tenants → shipments (unique tenant and AWB) → ndr_events (tenant and NDR identifier) → conversations (one per event). Attempt timestamps drive SLA. Received, posted, replied and closed timestamps have distinct meanings.
- conversations → messages, conversation_states, human_assignments, recovery_metrics and shipment_timeline. Timeline triggers reject updates and deletions. audit_logs record desk commands. opt_outs suppress the shipment across events. No phone field is imported. Chat content is sensitive and stays on private storage.
- recovery_actions → action_attempts. Each action has a stable digest over event, operation and canonical application payload. Confirmed edits create a distinct payload. Maintenance jobs process bounded retries. integration_health stores method, response code and timing per tenant. background_jobs stores page cursors and check deadlines. brand_configs stores automatic outreach and return cost assumptions.

## Transitions
New → Waiting after a web chat post. A customer reply enters Responded and then Action required. Structured extraction uses scripts and phrase rules, with an optional local Ollama fallback validated using Zod. The fallback sees masked digits and no shipment object. It cannot select URLs or execute tools. Confirmations bind to stored proposals. An explicit online payment request can request a prepaid link directly. STOP preempts the assistant and human takeover. A silent case receives at most one reminder then enters Human. Manual messages preserve context.

Executing → Verification on ambiguous transport results. An accepted shipment read-back moves a case to Monitoring or Returned. A matching delivered status moves the case to Delivered. The dashboard requires both Delivered and a verified action. Closed pilot simulations never increment verified rescue. No attempts are inferred from unlabelled records.

## Integration and failure handling
See README for HTTP contracts. Poll open events 50 at a time, respecting next_page. The webhook handler re-fetches the AWB from the configured tenant before ingesting. All calls share per-key request accounting for a rolling minute. Retry reads with jittered exponential backoff and honor Retry-After. For uncertain mutations read the shipment before another POST. Compare date and slot, address fields, payment mode, return status or suppression. Reuse the original Idempotency-Key. Stop for conflicts. Persist attempts before continuing. A worker checks pending records after restart.

The Vercel adapter changes persistence and scheduling. See DEPLOYMENT.md. Local locks coordinate one process only. Keep production replicas disabled until database-level serialization, access policies, per-user audit, retention and incident procedures are implemented.
