---
docType: section
title: Metrics
description: Find explanations of result measures and terms.
order: 20
---

# Metrics

These explanations help you understand the measures and terms used in results. Start with an article or look up a term below.

::children

## Results terms

- **Held-out rows:** Rows left out of training for the model that made those predictions.
- **Balanced accuracy:** Find the share correctly predicted within each class, then average the shares so each class counts equally. See [balanced accuracy](/help/metrics/balanced-accuracy).
- **Mean across folds:** In Cross-Validation, score each held-out fold separately, then average the fold scores.
- **Accuracy:** The share of rows for which the model predicted the correct class.
- **Baseline:** A reference score for judging improvement on a simple rule.
- **Most frequent class:** The baseline that always picks the commonest answer.
- **Random guesses by class share:** The baseline that guesses according to how common each class is.
- **Percentage point:** A unit for the difference between percentages, such as five points from 75% to 80%.
- **Train–test gap:** Training balanced accuracy minus held-out balanced accuracy for the same split. For Cross-Validation, average those differences across folds.
- **Standard deviation:** Describes how far fold scores tend to spread around their mean.
- **Interquartile range:** The width of the middle half of the fold scores.
- **Precision:** Of the rows predicted to be in a class, the share that really belong to it.
- **Recall:** Of the rows that actually belong to a class, the share the model found.
- **F1:** Combines precision and recall into one score that drops when either is low.
- **Macro-F1:** Averages F1 equally across classes. See [Macro-F1](/help/metrics/macro-f1).
- **Matthews correlation coefficient (MCC):** A score for agreement between predicted and actual classes across correct predictions and errors. Higher values indicate stronger agreement.
- **Area under the receiver operating characteristic curve (ROC-AUC):** Summarises how well the model ranks members of a class ahead of other rows across possible cutoffs.
- **Average precision:** Summarises precision as the score cutoff changes and the model finds more members of a class.
- **Log loss:** Measures how much chance the model gave to the answers that actually happened. Confident wrong answers increase the loss sharply.
- **Brier score:** Measures squared gaps between predicted chances and what happened. Smaller gaps give a lower score.
- **Calibration:** Checks whether predicted chances match how often events happen.
- **Expected calibration error (ECE):** Averages gaps between predicted chances and observed outcomes across groups, giving larger groups more weight. See [expected calibration error](/help/metrics/expected-calibration-error).
- **True class:** The recorded answer for a row.
- **Predicted class:** The model's answer for a row.
- **Confusion matrix:** A table that counts each pairing of recorded and predicted answers.
- **Positive class:** The category treated as the yes answer in a two-category check.
- **False positive:** Predicting the positive answer when the actual answer is negative.
- **False negative:** Missing the positive answer when it is present.
- **Probability threshold:** The cutoff that turns a predicted chance into a yes-or-no decision for the positive class. This applies to binary targets with probability estimates.
- **Fit time:** Time spent training the model.
- **Fit + score across folds:** Time spent training and evaluating the folds in Cross-Validation.

### Feature importance

Held-out permutation importance measures the change in balanced accuracy when a feature's values are shuffled on held-out rows. A positive drop means the score fell; a negative drop means it rose. These are signed differences in percentage points, not proof of cause.

For One-Shot, variation describes standard error from repeated-shuffle noise. For Cross-Validation, it describes standard deviation across folds. Importance is unavailable for older runs without saved evidence or when measurement failed. It is also unavailable when held-out balanced accuracy does not exceed the most-frequent-class baseline: the same split is compared for One-Shot, and partition means are compared for Cross-Validation.

## Comparison terms

- **Pooled held-out score:** Put held-out predictions together, then calculate one score from the combined predictions.
- **Error rate:** The share of predictions that are wrong. For a class, count errors among rows that actually belong to it.
- **Practical equivalence:** Differences inside the chosen range are treated as small enough to count as similar. The comparison uses matched Cross-Validation folds.
- **Equivalence width:** The range on each side of zero. One percentage point allows a difference of up to one point in either direction.
- **Equivalence probability:** The estimated chance that the expected balanced-accuracy difference between two models lies inside the chosen range, based on their paired evaluation.
- **Instance agreement:** Groups the same held-out rows by how many selected models got each row right. See [instance agreement](/help/metrics/instance-agreement).
