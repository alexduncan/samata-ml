---
docType: hyperparameter
title: "Tolerance"
description: "Control the threshold for stopping the fitting search for a boundary."
option: tol
models:
  - support-vector-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

Tolerance is the cutoff for the stopping rule used during fitting. A smaller value asks the solver to work to a tighter threshold.

## What it does

Use :ui[Tolerance] to set the threshold the solver uses when deciding whether it has finished. The training algorithm can spend more time on a tighter fit. This setting does not set the boundary’s shape directly. [Support vector machines and probability estimation](https://www.csie.ntu.edu.tw/~cjlin/papers/libsvm.pdf)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, keep the same kernel and inputs while comparing the preset with a slightly smaller tolerance. Use the same training strategy and weigh any held-out score change against the extra fitting time.

## When to change it

Keep the preset for your first run. Try a tighter threshold if you want to check whether extra fitting effort improves the held-out result. A smaller value alone gives you no guarantee.
