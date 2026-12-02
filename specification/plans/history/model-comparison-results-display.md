# History: Model comparison results display

**Plan:** [../model-comparison-results-display.md](../model-comparison-results-display.md)

## Implementation and verification log

| When (UTC) | Task | Agent (model) | Outcome / commands / evidence |
| ---------- | ---- | ------------- | ----------------------------- |
| —          | —    | —             | Not started                   |

## Plan review history

| Reviewed (UTC) | Agent (model) | Decision | Findings |
| -------------- | ------------- | -------- | -------- |

## Change log

| When (UTC)           | Change                                         | Reason                                                                                                                                                                                                                          |
| -------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-11-30T21:48:47Z | Initial draft                                  | Maintainer's results display request and supplied results specification. Added structure specimens and asked for selection, compatibility, highlight and scope decisions.                                                       |
| 2026-12-01T10:24:52Z | Specify results section headers                | Confirmed page-level h2 titles, separate purpose descriptions and populated interactive mockup panels.                                                                                                                          |
| 2026-12-01T10:30:30Z | Harmonise results specifications               | Linked the common presentation specification and kept route-specific decisions with this plan.                                                                                                                                  |
| 2026-12-01T11:59:10Z | Adopt styled chart and tile conventions        | Record directly visible data tables, fixed-size named plots with solid axes and one Help link per tile.                                                                                                                         |
| 2026-12-01T12:58:33Z | Confirm comparison table and details           | Use one table in aligned and mixed views, reuse it for cross-model metrics, settle the expanded rows and record detailed durations as future work.                                                                              |
| 2026-12-01T13:08:10Z | Settle selection, disclosure and marks         | Preserve owned selections and deselections, retire sort, keep disclosure during the visit and always explain unique comparable marks. Adopt the shared table in both previews and defer existing contrast fixes until after V1. |
| 2026-12-01T13:42:39Z | Invalidated approval                           | Revise the approved draft scope to preserve every existing metric, visual and control in the redesigned results views, and review the expanded mockup set.                                                                      |
| 2026-12-01T13:43:58Z | Retain existing results in Details             | Place the complete saved results and explanatory charts under concise summaries. The mockups are for layout review before plan submission.                                                                                      |
| 2026-12-01T15:20:15Z | Update review previews and contracts           | Document the supplied confusion-matrix scale, chart sizing, Help ownership and the refined results placements.                                                                                                                  |
| 2026-12-01T16:07:31Z | Refine the comparison controls                 | Keep the eight-model limit as an inline error, polish unavailable states and table columns, and match plot typography to the interface.                                                                                         |
| 2026-12-01T16:47:30Z | Start Storybook design review                  | Review the full aligned, mixed and supplemental comparison canvases alongside the existing application stories.                                                                                                                 |
| 2026-12-01T18:27:21Z | Put Lit components first                       | Reconcile the supplied drafts into repository component contracts, then build and test the Lit components in Storybook before saved-run integration.                                                                            |
| 2026-12-01T18:38:39Z | Draft the T1 component contracts               | Specify the Lit APIs, typed chart table input, UI states and Storybook cases for review before component construction.                                                                                                          |
| 2026-12-01T20:17:40Z | Approve both T1 table APIs                     | Record maintainer approval of `rowHeading` and the nullable `comparisonTable` payload. Propose the native Instance Agreement tile in Storybook and record the production Help dependency and remaining layout review.           |
| 2026-12-02T08:01:48Z | Approve the Storybook cases and results layout | The maintainer approved the T1 cases, Overview Details order, control placement and Instance Agreement Metric Tile rollout.                                                                                                     |
