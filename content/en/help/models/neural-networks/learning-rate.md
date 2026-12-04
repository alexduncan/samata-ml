---
docType: hyperparameter
title: "Learning rate"
description: "Adjust how far the network’s fitting method moves its weights in each round."
option: learningRate
models:
  - mlp-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

Learning rate controls the size of the steps the solver takes when it adjusts the network’s weights. It can affect whether the fitting search settles on a useful result.

## What it does

Use :ui[Learning rate] if the chosen solver makes it available. When a step is too large, it can send the weights past the point that improves the fit. Smaller steps can take longer. [Learning rate and convergence](https://developers.google.com/machine-learning/crash-course/linear-regression/hyperparameters)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, use the solver named under **Used when** for both runs. Keep the network size, seed and inputs fixed. Try a slightly smaller rate and compare scores on held-out flowers. If the iteration limit is low, smaller steps may give the model less time to learn a useful rule.

## When to change it

Begin with the preset. If a change makes the scores worse, return to that preset before trying another setting. This helps you see what caused the difference.
