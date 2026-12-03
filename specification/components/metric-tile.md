# Metric Tile

**Status:** partial · Tier: **Style primitive**. The shared style and stories are implemented. Numbered results and Instance Agreement use accessible Summary values while metric-specific Help articles are pending.

A Metric Tile shows one named result, its value or availability state, and a Help link. Use it for headline metrics in the [results presentation](../results-presentation.md#metrics-formats-and-evaluation-context).

## Markup and behaviour

- Group tiles in a list with `.metric-tiles` and use one `li.metric-tile` per observation.
- Render the value or named state in `.metric-tile-value` and its label in `.metric-tile-label`. Use the shared result formatter, retain the metric’s scope in the label and expose the exact finite value and unit through [Tooltip](tooltip.md).
- Every tile includes a separate native `a.metric-tile-help-link` to the Help article for that metric. Use a valid registered article path for each production tile, including tiles whose value is unavailable. The link opens through the existing Help route and modal.
- Keep a visible Help affordance on mouse, keyboard and touch. The visible label is **Understand Metric** in every tile. Include the metric name in the accessible name. Use the outlined Help icon with a 24 × 24 view box, render it at 1.5rem × 1.5rem and hide it from assistive technology. Reveal the label on hover, keyboard focus and devices without hover.

The visual references are the [binary results draft](../mockups/03-7a_results-binary-one-shot.html), the [multiclass results draft](../mockups/03-7b_results-multiclass-cross-validation.html) and [Instance Agreement in the Aligned comparison draft](../mockups/04-1_results-comparison-aligned.html#compatible-agreement). The [shared style](../../src/styles/metric-tile.styles.ts) is exercised under **Primitives → Metric Tile** and in the Aligned comparison canvas. The Help link sits 0.25rem from the top and inline end. It has a 0.5rem radius, 0.25rem block padding, 0.5rem start padding and 0.25rem end padding. Set the label to 0.75rem at weight 500 and leave 0.25rem before the icon. Its text appears on hover or keyboard focus and remains visible on devices without hover. It wraps when space is limited. A production tile requires a registered Help article for the named metric. [Metric Tile stories](../../src/styles/metric-tile.stories.ts)

The Aligned canvas and German Credit preview stories use fixture Help destinations. While metric articles are pending, the live numbered Overview shows balanced accuracy and Macro-F1 as labelled values with their exact-value tooltips and a separate terms disclosure. Compare Results presents Instance Agreement with its formatted share in Summary. Publish and register each metric's article before enabling its live tile link. [Help entry points](../plans/help-entry-points.md)

## Verification

Check that every tile has a metric-specific Help destination and accessible name. Verify link activation by keyboard and touch, focus return from Help, and legibility of the label with long names, narrow layouts and forced colours.
