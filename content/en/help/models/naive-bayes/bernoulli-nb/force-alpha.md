---
docType: hyperparameter
title: "Force smoothing"
description: "Control whether the model honours a smoothing value close to zero."
option: forceAlpha
models:
  - bernoulli-nb
surfaces:
  - src/features/models/model-option-copy.ts
---

Force smoothing controls whether Bernoulli Naive Bayes uses the exact smoothing you supply, even when it is very small. With the control off, the model can raise a tiny amount to its minimum.

## What it does

Use :ui[Force smoothing] beside the [Smoothing setting](/help/models/naive-bayes/bernoulli-nb/alpha). It does not choose a larger smoothing amount when your value is already above the model’s minimum. [Naive Bayes assumptions and variants](https://scikit-learn.org/stable/modules/naive_bayes.html)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, use petal length with `class` as the target. Choose a binarising threshold that leaves training flowers on both sides. Leave smoothing at its preset and compare with Force smoothing off and on. This shows why the toggle may leave the fit unchanged. Its effect matters for an amount so small that rare feature states can push estimates towards zero. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## When to change it

Leave the smoothing preset for a first fit. Consider the minimum if you need to avoid numerical problems while testing extremely small values.
