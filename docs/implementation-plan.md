# RecoverOS implementation plan
Baseline 23c34c8, clean main. Work on feature/recovery-command-center. Keep the two existing JSON reports as evidence. No customer details, secrets or database in source control.

| Phase | Files | Decision and verification |
|---|---|---|
| A | docs/discovery.md, docs/implementation-plan.md, OVERNIGHT_FINAL_REPORT.md | Add two-page maximum brief, change map and test log. Retain original DISCOVERY.md. |
| B | agent.ts, workflow.ts | Preserve four languages, policy gates, STOP and idempotency. Fix retractions, language changes, missing fields, contradictory turns and post-takeover state. Exercise new cases before replay. |
| B | db.ts, server.ts, cloud.ts, tms.ts | Add evidence and review storage, protect routes and tenant boundaries, validate retries. Preserve public contracts, encrypted tenant keys, ETag leases and paging. Check fixtures and hosted cases. |
| B | semantic.ts, prepare-ai.ts, fetch-model.mjs, semantic-test.ts | Keep pinned MiniLM and offline embeddings. Inspect latency and fail closed. |
| C–D | app/layout.tsx, app/button.tsx, app/styles.css, app/page.tsx | Keep Next, Inter, button primitives, responsive shell and existing secondary pages. Add global controls and dashboard components with live cohort drill-down. |
| D–F | app/operations.tsx, app/operations.css, app/metrics.ts | New KPIs, SLA panel, queue, saved filters, funnel, trend, risk factors, insights, quality and review views. Test desktop and mobile in Chrome. |
| E–G | customer.html, app/page.tsx, workflow.ts | Preserve separate capability chat and ownership. Join message evidence to the ledger. Display disputes and courier remarks only when present. |
| H–I | policies.ts, app/operations.tsx, server.ts | Persist brand controls and randomized policies, enforce on new eligible cases, measure exposure, show explicit costs and cohort coverage. |
| J | tests.ts, cloud-test.mjs, browser-test.mjs, evaluate.ts, full-replay.ts, regression.ts | Keep prior fixtures and gold labels. Run independent turns, baseline replay, failure recovery, policy and UI checks. |
| K | README.md, ARCHITECTURE.md, TESTING.md, DEPLOYMENT.md, docs/walkthrough.md | Update procedures and limits, diagrams, verification and live evidence. |
| Preserve | api/index.mjs, vercel.json, package-vercel.mjs, next.config.mjs, postcss.config.mjs, tsconfig.json, package*.json, Start RecoverOS.cmd, .gitignore, .env.example, implementation_plan.md | Retain root GitHub deployment, private model bundle, schedule and local launcher. Rebuild and smoke-test before promotion. |

Architecture under review: event intake → scoped conversation → interpretation → policy and consent → stable action key → POST and read-back → outcome monitoring. The dashboard only reports delivered rescues with evidence of a prior recovery action. All experiment assignments must predate exposure.
