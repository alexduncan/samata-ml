# History: Specification context quick wins from the 2026-11-30 documentation audit

**Plan:** [../spec-context-quick-wins.md](../spec-context-quick-wins.md)

## Implementation and verification log

| When (UTC) | Task | Agent (model) | Outcome / commands / evidence |
| ---------- | ---- | ------------- | ----------------------------- |
| —          | —    | —             | Not started                   |

## Plan review history

| Reviewed (UTC)       | Agent (model)                 | Decision | Findings                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------- | ----------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-11-30T13:29:45Z | Claude Code (claude-opus-5-5) | approved | Reviewed T1–T8; scout-verified AGENTS/README/ci.yml/release.ts/.gemini, plan_records history-split and backlog-add, close_plan link rewriting; guard prototype on main finds exactly the six anchors. Non-blocking: HUMAN.md L81 links state-and-storage #11-open-questions, which T3 must retarget to #10-open-questions (T7 guard would catch it); HUMAN line numbers drift +2; T3 §3 insertion point spans three paragraphs; workflow-steps lacks an explicit samples-and-upload-only sentence so T3 step 3 applies; T8 SECURITY.md apostrophe needs non-single-quote shell quoting. |

## Change log

| When (UTC)           | Change        | Reason                                                                                                                                                                                                                                                                                                       |
| -------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-11-30T10:14:25Z | Initial draft | Maintainer request to plan the samata-ml quick wins (items 1, 4 stale line, 6, 12-F2, 12-F5, 13 `.gemini` grant) from the 2026-11-30 specification and agent-instruction audit. Maintainer decisions 2026-11-30: create `BACKLOG.md` on `main` now; narrow the `.gemini` grant to the public upstream paths. |
