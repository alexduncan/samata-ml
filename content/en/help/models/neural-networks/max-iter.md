---
docType: hyperparameter
title: "Maximum iterations"
description: "Control how many fitting rounds the network can use before it stops."
option: maxIter
models:
  - mlp-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

The iteration limit gives the network’s solver a maximum number of rounds to improve the fit. The solver can stop before it reaches that limit.

## What it does

Use :ui[Maximum iterations] to give the fitting search a ceiling. In each round the solver updates the network’s weights. The table shows the cap Samata applies. [Training with backpropagation](https://developers.google.com/machine-learning/crash-course/neural-networks/backpropagation)

## Settings at a glance

::option-facts

## How it changes the model

For Iris Flower Species, compare two runs that differ only in how many rounds you allow. Fix the model seed so that the comparison starts from the same random choices. More rounds give the solver more chances to improve the training fit, but the held-out scores may stay the same or get worse.

## When to change it

Raise the limit if the first fit appears unfinished and you want to test whether extra time helps. Keep both the time and the held-out results in view.
