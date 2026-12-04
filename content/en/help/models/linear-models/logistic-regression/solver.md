---
docType: hyperparameter
title: "Solver"
description: "Choose the fitting method you want Logistic Regression to use."
option: solver
models:
  - logistic-regression
surfaces:
  - src/features/models/model-option-copy.ts
---

A solver is the method the model uses to search for weights during training. Choosing one affects how the search proceeds and which settings you can adjust.

## What it does

Use :ui[Solver] to see the available fitting methods. Some update weights together using the direction that improves the fit. Another updates one weight at a time. The table shows Samata’s restrictions, including the combination of penalty and solver. [Regularisation paths for generalised linear models](https://www.jstatsoft.org/article/view/v033i01)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, try the preset and a second solver with the same inputs, training strategy and a penalty both choices support. The model still learns a linear score. The routes the solvers take to fit it can differ in time or in the result they reach under the chosen limits.

## When to change it

If you want to adjust a particular setting, choose a solver that supports it. To compare fitting methods alone, keep the other adjustments as similar as possible and check both runtime and held-out results.
