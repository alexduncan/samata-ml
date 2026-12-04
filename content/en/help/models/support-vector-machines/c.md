---
docType: hyperparameter
title: "Regularisation strength (C)"
description: "Balance a wider margin against errors on the training rows."
option: C
models:
  - support-vector-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

Regularisation strength balances a wide margin against the cost of training errors. A larger `C` makes errors and margin violations more costly. A smaller `C` lets the model tolerate more of them in pursuit of a wider margin.

## What it does

Use :ui[Regularisation strength (C)] to balance the width of the margin with the cost of mistakes on training rows. The margin is the space the classifier tries to keep around its decision boundary. [Practical guide to support vector classification](https://www.csie.ntu.edu.tw/~cjlin/papers/guide/guide.pdf)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, use petal length and width with one fixed kernel. Compare the preset with a lower `C`. A lower value can tolerate more mistakes during training in exchange for the simpler separation. The two fits can behave differently near the overlap between species.

## When to change it

Try reducing `C` when your fit seems very sensitive to a few training examples. Keep the kernel and evaluation the same, then check whether the margin trade-off helps on held-out flowers.
