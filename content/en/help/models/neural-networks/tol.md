---
docType: hyperparameter
title: "Tolerance"
description: "Control the threshold for stopping when the network’s fit changes very little."
option: tol
models:
  - mlp-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

Tolerance tells the solver how small an improvement can be before fitting stops. A tighter stopping rule can give the solver more time to improve the fit.

## What it does

Use :ui[Tolerance] to set the threshold. It applies to the change the solver measures during training. The iteration limit can still stop the search. [Learning rate and convergence](https://developers.google.com/machine-learning/crash-course/linear-regression/hyperparameters)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, hold the seed, solver and inputs fixed and compare two tolerance values. A smaller tolerance may keep the solver going for longer. Even if it reaches a better fit on its training rows, the held-out results may show no improvement.

## When to change it

Start with the preset. Try reducing it if you want to see whether fitting a little longer makes a difference. Check the held-out scores before making a longer run your usual setup.
