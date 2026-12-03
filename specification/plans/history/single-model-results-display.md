# History: Single-model results display

**Plan:** [../single-model-results-display.md](../single-model-results-display.md)

## Implementation and verification log

| When (UTC) | Task | Agent (model) | Outcome / commands / evidence |
| ---------- | ---- | ------------- | ----------------------------- |
| —          | —    | —             | Not started                   |

## Plan review history

| Reviewed (UTC)       | Agent (model)         | Decision          | Findings                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------- | --------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-03T00:47:53Z | Codex (gpt-6.2-astra) | changes-requested | MAJOR T1: the normal journey compares frozen report scores to fresh training within round-off, but the installed web-ml 0.3.0 public hyperparameters.md documents that omitted MLP randomState uses Math.random. classifier-adapters.ts forwards the partition seed separately from estimator options. Keep catalogue defaults and compare the fixture to its originating saved run at capture time. In ordinary verification check frozen provenance, folds, capabilities, internal report invariants and story-to-fixture fidelity without expecting a later fit to reproduce the scores. |

## Change log

| When (UTC)           | Change                                                     | Reason                                                                                                                                                                                                             |
| -------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-11-30T21:48:47Z | Initial draft                                              | Maintainer's results display request and supplied results specification. Added structure specimens and asked for scope, metric, confusion display and persistence decisions.                                       |
| 2026-12-01T10:24:52Z | Specify results section headers                            | Confirmed page-level h2 titles, separate purpose descriptions and populated interactive mockup panels.                                                                                                             |
| 2026-12-01T10:30:30Z | Harmonise results specifications                           | Linked the common presentation specification and kept route-specific decisions with this plan.                                                                                                                     |
| 2026-12-01T11:59:10Z | Adopt styled chart and tile conventions                    | Record directly visible data tables, fixed-size named plots with solid axes and one Help link per tile.                                                                                                            |
| 2026-12-01T13:43:58Z | Retain existing results in Details                         | Place the complete saved results and explanatory charts under concise summaries. The mockups are for layout review before plan submission.                                                                         |
| 2026-12-01T15:20:15Z | Update review previews and contracts                       | Document the supplied confusion-matrix scale, chart sizing, Help ownership and the refined results placements.                                                                                                     |
| 2026-12-03T00:33:19Z | Add German Credit preview checkpoint                       | Review the complete design contract independently, then build eight isolated Storybook previews from real runs and pause for maintainer feedback before the numbered route changes.                                |
| 2026-12-03T00:48:00Z | Verify capture provenance without relying on repeated fits | Address the first independent review by checking the exact frozen projection against the originating runs and stable structural evidence against later runs. Keep catalogue defaults and the fixed partition seed. |
