---
docType: concept
title: Regularisation
description: See how a training penalty can help a model learn patterns that carry over to new rows.
summary: Regularisation changes how a model learns so that it relies less on quirks of the training rows.
order: 20
terms: [regularise]
surfaces:
  - src/features/models/model-option-copy.ts
---

Regularisation changes how a model learns so that it relies less on quirks of the training rows. Adding a penalty for large weights is one way to help a model make better predictions on new rows.

## The idea

A weight controls how strongly a model uses an input to make a prediction. A weight penalty adds a cost for certain values while the model learns. The model then has to balance fitting the training answers with keeping that cost low. Stronger penalties can keep one measurement from dominating, but they can also hide useful patterns. [How weight penalties affect learning](https://developers.google.com/machine-learning/crash-course/overfitting/regularization)

## An example

Load Iris Flower Species and predict `class` with logistic regression using the four flower measurements. Choose a weight penalty, then train twice with the same solver, penalty and training strategy. Change only :ui[Regularisation strength (C)] between runs. A smaller `C` gives the penalty more influence. Compare held-out balanced accuracy and errors for each species. The same strength can suit one set of features better than another. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## Where it matters

Look at the [settings available for your model](/help/configure-model) before you choose a penalty. A closer fit to the training rows can come with more errors on held-out rows. Read [the single-model results](/help/metrics/understanding-results) to check whether a change improved predictions on rows left out of training.
