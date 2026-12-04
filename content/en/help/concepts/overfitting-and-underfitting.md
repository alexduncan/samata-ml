---
docType: concept
title: Overfitting and underfitting
description: Compare training and held-out evidence to see whether a model has learned too much detail or too little.
summary: Overfitting means fitting details that do not carry over to new rows. Underfitting means missing useful patterns even in the training data.
order: 23
terms: [overfitting, underfitting]
surfaces:
  - src/features/models/model-option-copy.ts
---

Overfitting means learning details of the training rows that do not carry over to new rows. Underfitting means missing useful patterns even in the training data. Checking both kinds of evidence helps you decide what to try next.

## The idea

A model can score well on the rows it learnt from and much worse on rows held back from training. That gap can be a sign of overfitting. A model that does poorly on both sets of rows may be underfitting. Scores can also be low when the inputs give little evidence about the answer. [How training and validation scores reveal overfitting](https://developers.google.com/machine-learning/crash-course/overfitting/overfitting)

## An example

Load Iris Flower Species and train a decision tree to predict `class` from the same four flower measurements in two runs. Give the first tree a small :ui[Maximum depth], then allow a deeper tree in the second run. Keep the training strategy fixed. Compare the held-out scores. If a run shows a large train–test gap warning, read the training and held-out scores in the warning.

A shallow tree may miss distinctions between species. A deeper tree can learn more distinctions, including details that happen to separate only these training flowers. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## Where it matters

Use [single-model results](/help/metrics/understanding-results) to check which classes account for errors. If the results show a large train–test gap, try a simpler model or check whether your inputs give away the answer during training. When held-out scores are low, you can also look for useful new inputs or a model that can capture more of the pattern. [Choosing useful features](/help/select-features)
