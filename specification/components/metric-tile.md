# Metric Tile

**Status:** implemented · Tier: **Style primitive**. Numbered Overview and Calibration and comparison Instance Agreement use the shared tile.

A Metric Tile shows one named result, its value or availability state, and a Help link. Use it for headline metrics in the [results presentation](../results-presentation.md#metrics-formats-and-evaluation-context).

## Markup and behaviour

- Group tiles in a list with `.metric-tiles` and use one `li.metric-tile` per observation.
- Render the value or named state in `.metric-tile-value` and its label in `.metric-tile-label`. Use the shared result formatter, retain the metric’s scope in the label and expose the exact finite value and unit through [Tooltip](tooltip.md).
- Every tile includes a separate native `a.metric-tile-help-link` to the Help article for that metric. Use a valid registered article path for each production tile, including tiles whose value is unavailable. The link opens through the existing Help route and modal.
- Keep a visible Help affordance on mouse, keyboard and touch. The visible label is **Understand Metric** in every tile. Include the metric name in the accessible name. Use the outlined Help icon with a 24 × 24 view box, render it at 1.5rem × 1.5rem and hide it from assistive technology. Reveal the label on hover, keyboard focus and devices without hover.

The visual references are the [binary results draft](../mockups/03-7a_results-binary-one-shot.html), the [multiclass results draft](../mockups/03-7b_results-multiclass-cross-validation.html) and [Instance Agreement in the Aligned comparison draft](../mockups/04-1_results-comparison-aligned.html#compatible-agreement). The [shared style](../../src/styles/metric-tile.styles.ts) is exercised under **Primitives → Metric Tile** and in the Aligned comparison canvas. The Help link sits 0.25rem from the top and inline end. It has a 0.5rem radius, 0.25rem block padding, 0.5rem start padding and 0.25rem end padding. Set the label to 0.75rem at weight 500 and leave 0.25rem before the icon. Its text appears on hover or keyboard focus and remains visible on devices without hover. It wraps when space is limited. A production tile requires a registered Help article for the named metric. [Metric Tile stories](../../src/styles/metric-tile.stories.ts)

The live numbered Overview links balanced accuracy and Macro-F1 to `/help/metrics/balanced-accuracy` and `/help/metrics/macro-f1`; Calibration links expected calibration error to `/help/metrics/expected-calibration-error`. Compare Results links Instance Agreement to `/help/metrics/instance-agreement`. Unavailable tiles retain their links. The German Credit previews use the same captured evidence as the numbered view.

## Verification

Check that every tile has a metric-specific Help destination and accessible name. RF-MODEL-1, RF-MODEL-2, RF-COMPARE-1 and RF-COMPARE-2 exercise the production routes, including unavailable states, keyboard and touch activation, focus return, narrow layouts and forced colours.
