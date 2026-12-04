---
docType: concept
title: Solvers and gradient descent
description: Learn how training adjusts a model and why different solvers can take different paths.
summary: A solver chooses how to adjust a model during training. Gradient descent uses the slope of a training cost to choose its next step.
order: 21
terms: [gradient descent, solvers]
surfaces:
  - src/features/models/model-option-copy.ts
---

A solver chooses how to adjust a model during training. Gradient descent is one method it can use to reduce the cost of the model’s mistakes.

## The idea

Training gives the current model a cost, often called a loss. The gradient tells you how that cost would change if you adjusted the model’s weights a little. Gradient descent takes a step in the opposite direction to the slope so that the cost tends to fall. A large step can pass a useful point, while small steps can take longer. Some solvers also use information about changing slopes or update one weight at a time. [How gradient descent reduces training loss](https://developers.google.com/machine-learning/crash-course/linear-regression/gradient-descent)

## An example

Train a logistic regression model on Iris Flower Species with `class` as the target and both petal measurements as features. Train a second model with a different :ui[Solver]. Check the form notes and use a penalty allowed by both solvers. Keep the same features and training strategy so the two results cover the same held-out rows. Compare fit time and balanced accuracy. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## Where it matters

Check the [model settings](/help/configure-model) to see which controls apply to your solver. The solver changes how a model learns. A quick fit can be useful while you try ideas, and the [held-out results](/help/metrics/understanding-results) tell you how well the fitted model predicted new rows.
