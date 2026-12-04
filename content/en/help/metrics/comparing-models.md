---
docType: workflow
title: Comparing models
description: Check which results can be compared and decide whether a difference is large enough to matter to you.
order: 11
surfaces:
  - src/features/results/app-results-view.ts
  - src/features/models/app-model-builder-view.ts
  - src/features/shell/app-sidebar.ts
---

Use :ui[Compare Results] to inspect two or more saved runs for the current dataset and target. Start with the evaluation method and the headline scores so you can judge which comparisons the saved predictions support.

## Check that the runs used comparable evidence

Check :ui[Evaluation method] in :ui[Overview]. A One-Shot score describes one held-out test split. A pooled Cross-Validation score combines predictions from every held-out group before calculating the score. You can read valid results from different methods side by side. The app explains when mismatched rows or folds make an analysis unavailable. [Training strategies and held-out rows](/help/training-setup)

Read [balanced accuracy](/help/metrics/balanced-accuracy) and [Macro-F1](/help/metrics/macro-f1) alongside :ui[Class Errors]. A higher headline score can coexist with more errors for a class you care about. Check how many held-out rows each class had. A few rows give you limited evidence about performance on that class.

## Decide how much difference matters

Use :ui[Model A] and :ui[Model B] to choose which pair to examine. :ui[Pairwise Comparison] shows how the counts of actual and predicted classes differ for the same held-out rows. [Instance agreement](/help/metrics/instance-agreement) shows the share of matched rows all selected models classified correctly.

For a pair with matching Cross-Validation folds, choose :ui[Show details] in :ui[Practical Equivalence]. Choose an :ui[Equivalence width (percentage points)] that reflects the smallest score difference you care about. The chart estimates the chances that either model scores meaningfully higher or that the difference falls within your chosen width. The probabilities describe uncertainty given the paired fold results and the analysis assumptions.

## Try it with Iris Flower Species

Set `class` as the target. Train two models using :ui[Cross-Validation] with the same fold count. Give one model only the petal measurements and the other model all four measurements. Open :ui[Compare Results] and compare their errors for `Iris-versicolor`. In :ui[Practical Equivalence], widen the range and check how the share within the range changes. Pick a width that would make sense for the decision you want the model to support. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## Results terms

::terms[comparison]
