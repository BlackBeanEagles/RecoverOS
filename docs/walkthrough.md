# RecoverOS walkthrough · 18 minutes

Use a fresh sandbox NDR under the dedicated test key. Keep the operations account and customer capability URLs off the shared screen. Rehearse first in Pilot, which simulates actions. Use a serviceable PIN and choose a non-Sunday date within three days in India.

| Time | Demonstration |
|---|---|
| 0–2 min | Explain the 18% first-attempt failure rate for COD and ₹150–200 cost per return. Operators currently chase exceptions by phone. Point out which costs and outcomes are unknown. |
| 2–4 | Open the command center. Call out the selected source, overdue contacts and NDR cohort. Switch the trend to contact rate. Compare Overdue, Due soon and Late contact. Select a row with the arrow keys, show the contributing points and press Enter. Compare the attempt deadline to the first web post. |
| 4–7 | For an unreachable case open Customer chat. Say “I don't want to cancel. Please deliver tomorrow.” Then “Kal nahi, parso shaam ko bhejna.” Check the proposed IST date. If invalid, supply an eligible date. Ask “Speak in Tamil now.” Review the slot before confirming. |
| 7–9 | Send “ஆம்” once. Show the ledger, action confirmation, submitted request and TMS read-back. Repeated consent must produce one booking. Explain why a lost POST response requires checking the shipment before retrying with the same key. A verified booking stays in monitoring until delivery. |
| 9–11 | On a different case say “Nobody called me.” Show the courier remark if available. Take over, check the evidence and record a quality review. Choose a target intent only if a single turn is meaningful. Demonstrate replay without changing the shipment. Show manual reply and resume. Demonstrate STOP last on a disposable case. |
| 11–13 | Show risk points, decision latency, detected language and incorrect recommendations in AI quality. Distinguish model timing from whole-decision timing. The score orders work and has no probability interpretation. |
| 13–15 | Show logged expenses and coverage. Vary the assumed incremental share to estimate avoided freight. Explain why extra deliveries require a control group. |
| 15–17 | In Pilot, create a no-reminder study for one reason. Start two untouched cases with that reason and brand. Show paired assignment. Exposure waits for the reminder decision. Use the isolated exception-test.ts fixture to demonstrate both outcomes without waiting. Explain how to compare SLA, contacts, verified outcomes and costs when both arms have matured. End the simulation. |
| 17–18 | Use the architecture diagram. Explain credentials, stable action hashes, the private snapshot lease and the trade-off between a small pilot and a transactional service. |

## Wrong reschedule role-play

“I’m taking ownership of this shipment. I’ll pause automated replies, check what the customer confirmed and compare it with the TMS timeline. I’ll ask dispatch whether the booked attempt can still be changed. I won’t promise a replacement slot until the customer confirms it and the TMS shows it. If a correction is unavailable, I’ll keep the case with the desk and explain the options. We’ll inspect other bookings made under the same rule, disable that action for the brand if necessary, and add this sequence to the regression suite before restoring it.”

Preserve the event, proposed and confirmed fields, action key, attempts, response and read-back. Record a review without adding identifying details. The sandbox has no general undo route.

## First week

Reconcile incoming NDR counts daily. Track p50 and p95 delay to first contact, on-time share, replies, unresolved age, duplicate bookings, opt-outs, incorrect recommendations, unsupported language and handoff load. Sample every dispute, wrong action and suppression failure. Segment by language, reason, attempt and brand. Stop affected automation on duplicate bookings or ignored opt-outs. Later join the full dispatch and mature final status feeds for RTO, reattempt success and incremental cost per additional delivery. Record actual expense coverage before interpreting unit cost.
