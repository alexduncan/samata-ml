---
docType: hyperparameter
title: "Tolerance"
description: "Control how small an improvement can be before fitting stops."
option: tol
models:
  - logistic-regression
surfaces:
  - src/features/models/model-option-copy.ts
---

Tolerance is a stopping setting for a fitting search. It lets the solver stop when the change it measures is small enough.

## What it does

Use :ui[Tolerance] to adjust the stopping threshold. The facts below give the preset for your solver. This setting governs the search for weights, while classification uses predictions from the fitted weights. [Model convergence and loss curves](https://developers.google.com/machine-learning/crash-course/linear-regression/gradient-descent)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, compare two runs with the same model inputs, solver and strategy. A smaller tolerance may keep the solver working longer. It can still stop at the iteration limit. A tighter stop rule can leave the held-out predictions unchanged even if the solver finds different weights.

## When to change it

Leave the preset for a first run. Try a smaller tolerance when you want to check whether there is a benefit to fitting longer, then weigh any difference in held-out results against the extra time.
