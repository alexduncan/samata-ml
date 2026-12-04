---
docType: concept
title: Stopping tolerance
description: Learn how a training solver decides that its latest steps make too little difference to continue.
summary: A stopping tolerance sets how small a change must be before a training solver can stop.
order: 22
terms: [stopping tolerance]
surfaces:
  - src/features/models/model-option-copy.ts
---

A stopping tolerance helps a training solver decide when the fit has changed too little to keep working. You can use it to trade training time for a more precise fit.

## The idea

Each training step may make the fit a little better. A solver may stop when the change it watches becomes small enough. Different [solvers](/help/concepts/solvers-and-gradient-descent) check different quantities, such as a change in training loss or the slope near the current fit. The maximum number of steps can also end training. [Tolerance in an iterative solver](https://scikit-learn.org/stable/modules/generated/sklearn.linear_model.LogisticRegression.html)

## An example

Load Iris Flower Species and predict `class` from the petal measurements with logistic regression. Train one model with the starting settings, then train a second with a smaller :ui[Tolerance]. Keep the solver, features and strategy the same. Compare fit time and held-out balanced accuracy. The smaller tolerance may make training take longer while the two models still predict the same species for most flowers. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## Where it matters

Use the [model settings](/help/configure-model) to check which stopping controls are available. :ui[Tolerance] is about changes during training. Use the [held-out results](/help/metrics/understanding-results) to decide whether a more precise fit gives you better predictions on new rows.
