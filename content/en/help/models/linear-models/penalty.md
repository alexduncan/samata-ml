---
docType: hyperparameter
title: "Penalty"
description: "Limit the complexity of Logistic Regression by putting a cost on its fitted weights."
option: penalty
models:
  - logistic-regression
surfaces:
  - src/features/models/model-option-copy.ts
---

A penalty adds a cost for large weights when the model fits. This is a form of regularisation, which can make the fitted rule less sensitive to quirks in the training rows.

## What it does

Use :ui[Penalty] to choose how the cost is calculated. The table describes the forms Samata makes available with each solver. [Statistical learning, chapters 4 and 6](https://www.statlearning.com/)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, petal length and petal width can carry similar information. A form of penalty that can set some weights to zero may leave one measurement out of the fitted rule. A form that shrinks weights can retain both with smaller effects. Neither outcome tells you whether a flower’s measurements cause its species.

## When to change it

Try a penalty if training scores look good but the model struggles on held-out flowers. Keep the inputs and [training strategy](/help/training-setup) the same, then check the new score on held-out rows. If the fit becomes too simple, compare a weaker penalty.
