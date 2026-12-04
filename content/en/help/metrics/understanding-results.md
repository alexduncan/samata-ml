---
docType: workflow
title: Understanding results
description: See which rows your scores describe and use them to find strengths and errors in one model.
order: 10
surfaces:
  - src/features/results/app-model-results.ts
  - src/features/models/app-model-builder-view.ts
---

Read one model’s results to see how well it predicted answers on rows held back from training. Open the headline scores first, then check the class counts to see where the model made mistakes.

## Check which rows were scored

Open :ui[Training Details] to check the saved dataset, target, features and strategy. In a One-Shot run, the model was scored on the test split. In a Cross-Validation run, each group of rows took a turn being held out. The app combines the predictions from those groups to calculate the headline scores. The final model refitted on all eligible rows has a separate role. The displayed scores come from the earlier held-out checks. [Training strategies and held-out rows](/help/training-setup)

Start with :ui[Overview] to read [balanced accuracy](/help/metrics/balanced-accuracy) and [Macro-F1](/help/metrics/macro-f1). Balanced accuracy gives each class equal weight when checking how often its rows were correctly classified. Macro-F1 also takes account of predictions that assigned the wrong rows to a class. Use :ui[Show details] to put the scores alongside the available baselines. Use :ui[Show details] in :ui[Fold Scores] to see the individual checks and, for Cross-Validation, the fold mean.

## Follow an error back to the class

In :ui[Class Predictions], find the row for the actual class and the column for the predicted class. Counts down the diagonal are correct. A count elsewhere tells you which actual class the model confused with which predicted class. Open the details if you want to check the counts alongside the per-class scores.

For binary results with the data available, :ui[Probabilities & Threshold] lets you try a cutoff for predicting the positive class. Moving the cutoff shows how the outcome counts change for those same held-out rows. The saved model and saved scores stay fixed. When :ui[Calibration] is available, [expected calibration error](/help/metrics/expected-calibration-error) describes how closely predictions with a given confidence match observed outcomes.

## Try it with Iris Flower Species

Set `class` as the target and use the petal measurements as features. Train a classifier using :ui[Cross-Validation] and choose :ui[View Results]. Compare the headline balanced accuracy with the mean under :ui[Fold Scores]. The headline uses all held-out predictions together. The fold mean gives each fold’s score equal weight. Then find the row for `Iris-versicolor` in :ui[Class Predictions] and check whether any of its flowers were assigned another species. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## Results terms

::terms[single]
