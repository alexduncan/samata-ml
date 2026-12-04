# History: Help modal breadcrumbs, Back trail and in-article anchors

**Plan:** [../router-help-history-and-dynamic-topics.md](../router-help-history-and-dynamic-topics.md)

## Implementation and verification log

| When (UTC)           | Task | Agent (model) | Outcome / commands / evidence                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------- | ---- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| —                    | —    | —             | Not started                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-12-04T01:48:58Z | T1   | Codex (GPT-6) | bun run check passed 933/933 with listener permissions; build compiler and loader focused tests 64/64; bun run content:check and bun run lint passed; bun run audit:docs --require-reviewed 0 stale and 0 unreviewed. Fixture proves Unicode/duplicate H4 target with inherited locale success and translated missing target failure. Loader test outside Likely files verifies the scoped runtime sanitiser. No output written for failed anchor validation. |
| 2026-12-04T01:51:42Z | T2   | Codex (GPT-6) | Focused router tests 39/39, bun run check 938/938 and bun run lint passed. Tests cover guarded departure, provisional underlay republication during a Help request, same-topic no history change, distinct overlay sequence, same-origin click filtering, canonical direct and traversed Help hashes and unchanged About/Privacy handling.                                                                                                                    |

## Plan review history

| Reviewed (UTC)       | Agent (model) | Decision | Findings                                                                                                                                                        |
| -------------------- | ------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-04T01:43:07Z | Codex (GPT-6) | approved | Confirmed T1–T4 with codebase-scout, including guarded history, effective locale validation, dialog focus geometry and three-browser verification. No blockers. |

## Change log

| When (UTC)           | Change        | Reason                                                                                                                                                                                                |
| -------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-04T01:36:07Z | Expanded stub | Maintainer approved a document-local Back trail and article title focus after Back, and requested independently verified closure. Existing browser dismissal and workflow preservation stay in force. |
