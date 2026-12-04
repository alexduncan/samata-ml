---
docType: hyperparameter
title: "Learning rate"
description: "Choose the size of the steps a solver takes while fitting a model."
option: learningRate
models:
  - logistic-regression
surfaces:
  - src/features/models/model-option-copy.ts
---

The learning rate controls how large a fitting step the solver can take. The step size can affect both how quickly the fit improves and whether it settles.

## What it does

Adjust :ui[Learning rate] when the setting is available for your solver. The table shows when Samata lets you set the value. [Learning rate and convergence](https://developers.google.com/machine-learning/crash-course/linear-regression/hyperparameters)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, use the solver named under **Used when** for both runs. Keep the two petal inputs and training strategy fixed, and try a slightly smaller rate on the second run. Smaller steps can make the search steadier, though it may need more rounds. A large step can skip past a good fit so that extra rounds bring little benefit.

## When to change it

Start with the preset. If a modest increase makes results less stable, return to the smaller rate and compare held-out performance with the same training strategy.
