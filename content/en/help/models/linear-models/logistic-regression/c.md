---
docType: hyperparameter
title: "Regularisation strength (C)"
description: "Change how strongly your chosen penalty limits the fit in Logistic Regression."
option: C
models:
  - logistic-regression
surfaces:
  - src/features/models/model-option-copy.ts
---

Regularisation strength sets how much the penalty discourages large weights. In Samata’s Logistic Regression, a smaller `C` makes the penalty stronger.

## What it does

Use :ui[Regularisation strength (C)] when a penalty is in use, as shown in the penalty settings. Think of `C` as an inverse strength. Increasing it gives the solver more freedom to fit the training rows. [Statistical learning, chapters 4 and 6](https://www.statlearning.com/)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, enable a penalty and compare the same inputs and training strategy before and after a modest decrease in `C`. The stronger penalty encourages smaller weights, which might help on held-out flowers if the first fit was sensitive to the particular training rows. If it gets too strong, useful differences can get lost.

## When to change it

Start with the preset for your first run. Try lowering `C` if a weaker penalty gives a strong fit to training data yet makes errors on held-out rows. A lower value gives you no promise of a better held-out result.
