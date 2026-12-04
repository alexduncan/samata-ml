---
docType: hyperparameter
title: "Maximum iterations"
description: "Give the solver more or fewer rounds to improve its fit."
option: maxIter
models:
  - logistic-regression
surfaces:
  - src/features/models/model-option-copy.ts
---

The iteration limit is the most work you let the solver do in one fit, counted in fitting rounds. The solver can stop earlier when its stopping rule is met.

## What it does

Use :ui[Maximum iterations] to set a ceiling. Samata applies the cap shown in the table. The ceiling alone tells you only how much work is allowed. [Learning rate and convergence](https://developers.google.com/machine-learning/crash-course/linear-regression/hyperparameters)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, use the same solver, features and strategy for two runs with different limits. A low limit may cut the search short. Once the solver stops improving enough to keep going, a larger ceiling may leave the result unchanged.

## When to change it

Try a higher limit if you suspect training stopped before reaching a good fit. Compare the extra time with the held-out results before using the same change on a larger dataset.
