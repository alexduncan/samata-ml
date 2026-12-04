# History: Contextual Help across the workflow

**Plan:** [../help-entry-points.md](../help-entry-points.md)

## Implementation and verification log

| When (UTC) | Task | Agent (model) | Outcome / commands / evidence |
| ---------- | ---- | ------------- | ----------------------------- |
| —          | —    | —             | Not started                   |

## Plan review history

| Reviewed (UTC)       | Agent (model) | Decision          | Findings                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------- | ------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-04T01:45:35Z | Codex (GPT-6) | changes-requested | MAJOR T2/T3 load contract: content-loader.ts:233–258 accepts loadContentIndex(domain, { locale, signal }), and its failed promises are evicted. T3 cannot carry index delivery failure into the existing modal by rerouting to the canonical model path: a fresh read can succeed with only the family listed and incorrectly render NOT_LISTED. Define a single resolution owner or an explicit retry that re-evaluates the family and preserves the unavailable state. MAJOR T3 stale chooser intent: app-model-builder-view.ts:941–947 only stores a numbered-result owner. Specify ownership during async resolution for both the chooser and numbered results and cover late completion after leaving the chooser as well as result displacement. Independent scout completion for the remaining surface contracts is pending. |

## Change log

| When (UTC)           | Change               | Reason                                                                                                                                                 |
| -------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-12-04T01:39:00Z | Expanded stub        | Maintainer authorised the recorded inspector deviation and family fallback. Scouts verified the results-fixes consumers and contextual Help contracts. |
| 2026-12-04T01:38:59Z | Invalidated approval | Keep task dependency fields limited to task IDs; retain landed corpus prerequisites in plan scope.                                                     |
| 2026-12-04T01:53:33Z | Invalidated approval | Record the inspector Escape guards, actual parity case, model selection ownership and fixed-note index checks found by the delegated scout.            |
