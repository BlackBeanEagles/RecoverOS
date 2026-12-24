export const issues = [
  "Intent classification",
  "Language mismatch",
  "Negation",
  "Address extraction",
  "PIN validation",
  "Date extraction",
  "Customer consent",
  "Action recommendation",
  "Policy violation",
  "TMS reconciliation",
] as const;
export const targets = [
  "reattempt",
  "address_update",
  "prepaid",
  "rto",
  "clarify",
  "opt_out",
  "human",
  "close_politely",
  "redirect",
  "no_promise",
] as const;
