---
docType: concept
title: Class weights and imbalance
description: See how giving rarer classes more weight can change a classifier’s errors.
summary: Class weights change how much each class counts during training. They can help a model pay more attention to classes with few examples.
order: 30
terms: [class imbalance, class weights]
surfaces:
  - src/features/models/model-option-copy.ts
---

Class imbalance means some answers appear much more often than others. Class weights can give errors on a rarer class more influence when a classifier learns.

## The idea

If you give every row the same weight, a class with many rows can account for much of the training signal. A higher weight makes each example in a class count for more. This can help the model spot more members of that class, while causing it to assign that class to some rows that belong elsewhere. A weight changes the influence of the existing examples. The number of examples stays the same. [Class weighting in support vector classifiers](https://scikit-learn.org/stable/modules/svm.html#unbalanced-problems)

## An example

Load Palmer Archipelago Penguins and predict `species` from bill length, bill depth and flipper length. Open column details for `species` to see how the counts differ. Train a support vector classifier twice with the same features and training strategy. Change only :ui[Class weights]. Compare the Chinstrap row and column in each held-out confusion matrix to see which errors changed. [Palmer Penguins dataset description](https://allisonhorst.github.io/palmerpenguins/)

## Where it matters

Check the [model settings](/help/configure-model) to see whether your classifier offers class weights. Read [balanced accuracy and per-class results](/help/metrics/understanding-results) before choosing a setting. Overall accuracy gives each held-out row equal weight. Balanced accuracy gives each class equal weight when it averages the share of rows classified correctly.
