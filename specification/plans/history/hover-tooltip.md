# History: Shared hover tooltip

**Plan:** [../hover-tooltip.md](../hover-tooltip.md)

## Implementation and verification log

| When (UTC) | Task | Agent (model) | Outcome / commands / evidence |
| ---------- | ---- | ------------- | ----------------------------- |
| —          | —    | —             | Not started                   |

## Plan review history

| Reviewed (UTC)       | Agent (model)       | Decision          | Findings                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------- | ------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-02T11:44:13Z | Codex (gpt-6-astra) | changes-requested | MAJOR: Visual reference and T1 conflict with visual-design.md section 1.1: no tooltip draft or HUMAN section 6 entry exists, while draft-only typography, border, surface and text choices are authorised. Name and create an unstyled draft, queue styling, record the awaiting-styling risk, and restrict styling to permitted shared sheets/minimum layout or record a scoped authorisation. MINOR: Current behaviour incorrectly retains the exact-value toggle; app-comparison-metric-table.stories.ts:169 confirms it is already absent. Scout verified paths, slots, native links, CSP, browser commands and consumer boundary; same-tree descriptions and interaction acceptance are coherent. Fixed-position inline-size/overflow probe passed Chromium, Firefox and WebKit; transformed/paint-contained ancestors remain a usage-limit documentation consideration. No upstream or storage contracts affected. Fresh independent reviewer explicitly spawned as Codex gpt-6-astra. |

## Change log

| When (UTC)           | Change        | Reason                            |
| -------------------- | ------------- | --------------------------------- |
| 2026-12-02T10:07:16Z | Initial draft | Compare Results Storybook review. |
