# Tooltip

**Status:** implemented · Tier: **2, presentational** · Element: `ui-tooltip`

Attach a short description to a native control or a read-only value. The caller owns the wording, localisation and any Help destination.

## API

| Slot      | Required content                                                                                |
| --------- | ----------------------------------------------------------------------------------------------- |
| Default   | One HTML trigger. Use a native link or button, or an HTML element made focusable by the caller. |
| `tooltip` | One `span` containing non-interactive text with a stable `id` and `role="tooltip"`.             |

Set `aria-describedby` on the trigger to the tooltip's ID. Keep both elements in the same DOM tree and retain any existing description IDs. Keep native links and buttons' default actions. A focusable read-only value can opt into tap by setting `data-tooltip-touch` on its trigger. Set `tabindex="0"` for a standalone value, or let a table's roving focus policy assign `0` and `-1`. The component has no public properties, host attributes, events, methods, CSS parts or custom properties.

```html
<ui-tooltip>
	<a class="help-tip" href="/help/metrics/recall" aria-describedby="recall-tip">Recall</a>
	<span class="help-tooltip" slot="tooltip" id="recall-tip" role="tooltip">
		The share of actual positive cases that the model identified.
	</span>
</ui-tooltip>

<ui-tooltip>
	<span tabindex="0" data-tooltip-touch aria-describedby="drop-tip">3.19 pp</span>
	<span class="tooltip-surface" slot="tooltip" role="tooltip" id="drop-tip">
		<span class="metric-name">Mean drop in balanced accuracy</span>
		<span class="metric-value">3.187526</span>
		<span class="metric-units">percentage points</span>
	</span>
</ui-tooltip>
```

Use the tooltip for definitions and exact values with units. For a metric, put its name, full-precision value and units in three stacked fields. Use “no units” for a unitless metric. Put long explanations, links and controls in a Help article. Supply the tooltip description through `aria-describedby` without duplicating it in a native `title`.

## Interaction and appearance

Mouse and hover-capable pen reveal the tooltip after 500ms. Keyboard focus opens it immediately. It stays open while the trigger has keyboard focus or the pointer is over the trigger or the tooltip. An opted-in read-only value toggles on touch. Escape, an outside tap, link activation, clipping and removal dismiss it. The tooltip preserves focus and stays dismissed after Escape until hover and focus have left, or until a new explicit value tap. Only one tooltip can be open in a document.

The fixed surface prefers the block-start side. It flips below if there is more room there, clamps to the available inline space and repositions on scroll and resize. It can extend outside an ordinary scrolling table. Keep its ancestors free of properties that establish a fixed containing block or clip its paint, such as a transform or paint containment. Keep tooltip copy short enough to fit in the viewport at narrow widths and enlarged text sizes.

The default surface uses a dark neutral background and white body text. Set `class="help-tooltip"` on the slotted span for contextual Help, using `--surface` for the light background and `--neutral-900` for the text. Both surfaces share a rounded shape, centred contents, a two-layer shadow and a system-colour border in forced colours. Placement keeps a gap for the trigger's focus ring. Tooltip text wraps, inherits the reading direction and does not animate. The Help anchor opens the full article in the routed content modal. Review the [structure draft](../mockups/00-6_tooltip.html) and the [Storybook examples](../../src/components/ui-tooltip.stories.ts) under **Components → Tooltip**.

## Verification

| Check  | Coverage                                                                                                                      |
| ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| TIP-01 | Hover delay, quick departure, travel onto the tooltip and Escape without focus loss.                                          |
| TIP-02 | Link description and native activation, tab order, read-only tap and focus in a dialog.                                       |
| TIP-03 | Native table scroll and clipping, viewport edges, 320 CSS px, enlarged text, RTL, forced colours, reduced motion and removal. |
| TIP-04 | Generated Manifest slots and malformed or empty slot examples.                                                                |
| TIP-05 | Structure draft, shared dark surface, stacked exact metric fields and review queue.                                           |
| TIP-06 | Light Help surface, dark value surface, inline link styling and keyboard focus, with long-label and RTL stories.              |
| TIP-07 | The Target Help tooltip stays adjacent to the link through scrolling and in narrow and short viewports.                       |

Use the Help Link and Read Only Value stories to check keyboard, touch and one screen reader. Tab to each trigger and confirm that the screen reader announces its name and description. Press Escape and verify that focus stays on the trigger. Tab onward and use Enter on the Help link to verify native navigation. Tap twice on the read-only value and once on the Help link.
