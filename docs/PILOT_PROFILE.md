# Pilot data profile

Local inspection of the authorized JSONL files before implementation. The repository excludes raw input. Counts use parsed JSON properties and distinct IDs. Null, absent or empty strings count as missing.

| Measure | Observed |
|---|---|
| NDR rows | 2,000 |
| Distinct AWBs and event IDs | 2,000 each, zero duplicate IDs |
| Event time range UTC | 11 Dec 2026 18:35:24 through 16 Dec 2026 18:30:18 |
| Daily failures in IST, 12–17 Dec | 406, 401, 407, 404, 380, 2. Boundary dates are partial. |
| Attempt | First 985, second 1,015 |
| Reason | Unreachable 757, address issue 462, future delivery 270, refused 266, cash unavailable 245 |
| Preferred language | Hindi 675, English 452, Tamil 260, missing 613 (30.65%) |
| Mode | 2,000 COD |
| Courier evidence | Text remark on all 2,000 rows, carrier identifier absent on all. No independent call recordings or GPS feed. Older hosted imports may lack retained remarks. |
| Missing fields | Zero missing across the 12 observed top-level fields. Nested fields can be absent, notably preferred language. |
| Final delivery or dispatch population | Unavailable for all events |
| Conversation examples | 300, with 94 English, 88 Hinglish, 69 Hindi and 49 Tamil. The seven observed top-level keys were populated on every example. |

The conversation file contains conversation ID, reason, language, city, brand, customer turns and gold label. It has no AWB join key. Never attach a gold outcome to a pilot shipment. Neither file supplies the denominator for a dispatch-level RTO estimate. Compare completed cohorts after joining a genuine outcome source. The dashboard reflects current stored cases in the selected source.
