# Shared hover tooltip

**Status:** implemented | **Updated:** 2026-12-02T12:37:21Z
**Authors:** Codex (GPT-6) | **Created:** 2026-12-02T10:07:16Z
**Verified by:** Codex (gpt-6-astra) | **Verified:** 2026-12-02T11:46:45Z | **Verification:** approved
**Verified hash:** sha256:e1a883fd91c2d5cddff0e813c6b1603fce9c9c08c1119e1009bc78321d86f5f2
**Implementation verified by:** — | **Implementation verified:** —

**History:** [history/hover-tooltip.md](history/hover-tooltip.md)

## Goal

**Current behaviour:** The Compare Results Storybook preview uses native hover titles for exact values and spelled-out units. The workflow already has native Help links and a route for Help content.

**Target behaviour:** Reuse one tooltip component for short text such as an exact measurement with its unit or a Help term's definition. Show it beside the trigger on pointer hover and keyboard focus. A non-link value can also reveal its tooltip on touch.

**Why:** Keep values and definitions discoverable in context without adding a control to every table or replacing the action of a Help link.

## Scope

**In scope**

- Specify, build and test a reusable Lit element for plain-text tooltips. Demonstrate a native Help link and a focusable read-only metric value in Storybook.

**Out of scope**

- Adopt the component in the [Compare Results table](model-comparison-results-display.md) or [Help entry points](help-entry-points.md).
- Author Help articles, define a Help modal, add navigation, or support interactive content inside a tooltip.

**Constraints and invariants**

- WCAG 2.2 AA, especially 1.4.13 and 2.4.11. Keep native trigger semantics, existing descriptions, triggers' own activation, and focus order.
- Use Baseline Widely available APIs, design tokens, localised caller text and existing CSP. Keep dependency and lockfile changes outside this task.

## Required reading

- [Component standards](../COMPONENTS.md) §§3–10 — closed Lit APIs, a11y, style and tests.
- [Visual design](../visual-design.md) §1.1 — draft styling and acceptance.
- [Compare Results](archive/model-comparison-results-display.md#t7--adopt-shared-exact-value-tooltips) and [Help entry points](help-entry-points.md) — consumer boundaries.

## Codebase context

- **Relevant specifications:** `specification/COMPONENTS.md` §§2–4 governs the tier, element prefix and component documentation template.
- **Relevant implementation:** `src/features/results/app-comparison-metric-table.ts` renders the numeric cells. `src/styles/help-link.styles.ts` styles native links. Neither owns the reusable behaviour.
- **Tests and commands:** `bun run storybook:manifest`, `bun run test:stories`, `bun run test:e2e` and `bun test tests/style-tokens.test.ts` cover browser behaviour and token usage.
- **Web guidance:** `interest-triggered-tooltips` and `position-aware-tooltips` — descriptive association, hover persistence and edge-aware placement. Interest invokers and anchor positioning lack the project's required cross-browser baseline. Use the existing pointer, focus and geometry APIs for both trigger variants.
- **Visual reference:** T1 adds the structure-only draft `specification/mockups/00-6_tooltip.html` for the two trigger examples, populated and dismissed states. Review the rendered interaction in Storybook. Until the draft is styled, reuse the existing informational notification style from `src/styles/notification.styles.ts` (`.notification.notification-info`) as a provisional text surface in the Lit shadow root. Add only the layout and visibility rules needed to position the tooltip, wrap its text and allow pointer entry. Use the existing trigger focus styles.
- **Domain skills:** `lit-component-implementer` for T1.
- **Assumptions requiring verification:** Check viewport collision and overflow behaviour inside a scrollable native table at 320 CSS px and 200% zoom.

## Technical decisions

| Decision  | Chosen approach and rationale                                                                                                     | Rejected alternative / trade-off                                                            |
| --------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Lifecycle | A Tier 2 presentational `ui-tooltip` with local transient state serves native triggers and read-only values.                      | CSS alone cannot deliver Escape dismissal and viewport-aware placement.                     |
| Semantics | The consumer sets `aria-describedby` to a stable same-tree tooltip ID before interaction. This works under Lit shadow boundaries. | A document-wide ID lookup cannot resolve an arbitrary element's shadow subtree.             |
| Platforms | Use pointer events, focus, keyboard, fixed positioning and measured placement with no new dependencies.                           | Limited-support interest and anchor APIs would require fallbacks for both trigger variants. |

### Interfaces and behaviour

- `src/components/ui-tooltip.ts` defines `ui-tooltip`. Two slots supply exactly one trigger element in the default slot and one text-only `<span slot="tooltip" id="…" role="tooltip">` in the named `tooltip` slot. Both children are declared in the consumer's render root. Use the caller-supplied ID in the trigger's `aria-describedby`, alongside any existing IDs. Tooltip text is supplied by the consumer and the component owns no translatable strings. No public properties, attributes, events, methods, CSS parts or custom properties.
- Consumers keep existing interactive elements and their default activation. A read-only trigger supplies `tabindex="0"` when focusable, or `tabindex="-1"` when a parent owns a roving focus policy. The tooltip component adds no focusable wrapper. It never gives focus to the tooltip. Use `data-tooltip-touch` on a read-only trigger to opt that trigger into tap to reveal or dismiss. This is a marker on the consumer's trigger, never an attribute on the custom element. Leave native links and buttons' taps for their own action. A Help link activation closes the hint while its router opens the article.
- Open after 500ms mouse or hover-capable pen intent. Open immediately on keyboard focus. Touch activation toggles the read-only tooltip once, even when the tap also gives focus. Cancel the timer on departure. Keep the tooltip shown while the pointer traverses between adjacent trigger and tooltip, or keyboard focus remains on the trigger. Escape, outside tap, trigger removal and disconnect dismiss it. After Escape, suppress reopening until both hover and focus have left, or until a new explicit touch activation. Preserve the active element. Share at most one visible tooltip per document. Clean up all listeners, pending timers and instance registration on disconnect and on slot reassignment.
- Position adjacent to the trigger, preferring block start, flipping to block end where needed and clamping inline to the viewport. Keep it outside the normal layout and the table's scrolling box while the tooltip is open. Reposition on viewport and ancestor scrolling and resize. Hide if the trigger is clipped or off-screen. Avoid obscuring its focus indicator. Use logical styles, wrap long content and do not animate. Exercise a horizontally scrolling table and ensure text stays readable in forced colours and at 200% zoom.

## Specification changes

- [x] `specification/components/tooltip.md` — document the closed API, examples, tokens, accessibility, test matrix and usage limits.
- [x] `specification/README.md` — index the implemented component and its Storybook examples.
- [x] `specification/mockups/00-6_tooltip.html` and `specification/HUMAN.md` §6 — add the unstyled structure draft with required metadata and a styling review item pointing to the draft and Storybook.

## Implementation tasks

### T1 — Specify, build and verify the tooltip

- **Depends on:** None
- **Risk:** needs care — focus, native link activation and text descriptions must survive shadow DOM and scroll.
- **Likely files:** `src/components/ui-tooltip.ts`, `src/components/ui-tooltip.stories.ts`, `.storybook/fixtures/`, `tests/tooltip.e2e.ts`, `tests/fixtures/`, `specification/components/tooltip.md`, `specification/README.md`, `specification/mockups/00-6_tooltip.html`, `specification/HUMAN.md`
- **Must not touch:** `src/router/`, `src/features/results/`, `content/`, `vendor/`, `bun.lock`, `specification/mockups/mockups.css`
- **Implementation:** Document the API and build the tooltip element. Add co-located native-link, read-only value, long-label, RTL, scroll and edge-position stories. Exercise both slot states, including a missing trigger or text. Document Do / Don't usage and use Manifest-generated API documentation. Document how fixed positioning depends on the containing block, including use in a native scrolling comparison table and avoidance of ancestors that establish a fixed containing block or clip its paint. Add the semantic HTML draft and queue styling for review in Storybook. Keep the fixture and component styling within the draft scope of Visual Design §1.1.
- **Acceptance criteria:**
  - [x] TIP-01. Hover opens after 500ms, quick departure cancels, pointer travel onto the tooltip keeps it open and Escape dismisses it without moving focus or reopening under the same interaction.
  - [x] TIP-02. Keyboard focus opens the tooltip and reads its description while preserving the trigger's name and prior descriptions. Tab leaves as expected. Enter or tap on a Help link keeps its native activation. Touch can open and dismiss a read-only value.
  - [x] TIP-03. Check clipping, collision, scrolling, 320 CSS px, 200% zoom, long text, RTL, forced colours and reduced motion. A tooltip remains visible on hover long enough to read. A hidden or removed trigger leaves no stray tooltip, timer or listener. A second trigger replaces the first tooltip.
  - [x] TIP-04. The documented Lit API, stories and generated manifest agree. An invalid or empty slot configuration leaves the trigger operable without displaying an empty overlay.
  - [x] TIP-05. The two trigger examples have an unstyled draft and a human styling queue item. The provisional tooltip uses the existing informational notification styles. Storybook is the review surface for the interaction.
- **Verification:** `bun run storybook:manifest`, `bun run test:stories`, `bun run test:e2e tests/tooltip.e2e.ts`, `bun test tests/style-tokens.test.ts`, `bun run lint`, `bun run build` and `bun run check`. Manually check keyboard, touch and one screen reader in the table and Help-link stories. Check the draft metadata and human queue link.
- **Progress:** [x] Completed (2026-12-02T12:37:21Z)

## Verification and definition of done

- [x] All task acceptance criteria pass across the supported browsers. Complete the manual focus, zoom, touch and assistive-technology checks.
- [x] The component specification matches the implemented API and examples.
- [x] Type-check, lint and build checks pass. The staged-file hook and landing gate enforce formatting.

## Risks and open questions

- **Blocking:** None
- **Non-blocking:** Compare Results owns its table keyboard navigation. The tooltip only reacts to pointer, focus and supported touch activation on the trigger.
- **Non-blocking:** Awaiting a styled mockup. Review the tooltip in Storybook. After the draft is styled and promoted, port the approved treatment and add visual parity coverage.

## Escalations

None.

## Review fixes

None.
