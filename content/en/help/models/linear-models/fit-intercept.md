---
docType: hyperparameter
title: "Fit an intercept"
description: "Learn when a model needs a baseline score in addition to the weights for its inputs."
option: fitIntercept
models:
  - logistic-regression
surfaces:
  - src/features/models/model-option-copy.ts
---

An intercept is a baseline score the model learns for every row. It lets the model shift its scores even when the input values stay the same.

## What it does

Use :ui[Fit an intercept] to decide whether the model learns that baseline. With no intercept, the score from inputs that are all zero is zero. With an intercept it can differ. The baseline is the score in the model’s processed input space. [Statistical learning, chapters 4 and 6](https://www.statlearning.com/)

## Settings at a glance

::option-facts

## How it changes the model

With Iris Flower Species, train first using the petal measurements. Compare the same run with the intercept turned off. This places a stricter constraint on the model’s fit and can move the boundary between the flowers the model assigns to each species.

## When to change it

Keep the intercept if you have no reason to fix the baseline. Try removing it only if there is a good reason for a zero baseline in the scale the model uses, then check whether the held-out results support that decision.
