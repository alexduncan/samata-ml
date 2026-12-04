---
docType: hyperparameter
title: "Smoothing (alpha)"
description: "Allow for on or off inputs unseen in training without treating them as impossible."
option: alpha
models:
  - bernoulli-nb
surfaces:
  - src/features/models/model-option-copy.ts
---

Smoothing adds a small amount to the counts used to learn how often an input is on or off. It gives an unseen combination some room to occur.

## What it does

Use :ui[Smoothing (alpha)] to change the amount the model adds. The counts come from training rows grouped by class. A larger amount pushes the feature’s on and off estimates closer together. [Naive Bayes assumptions and variants](https://scikit-learn.org/stable/modules/naive_bayes.html)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, use petal length with `class` as the target. Choose a binarising threshold that leaves training flowers on both sides. A species may have no training flowers on the high side. Compare the preset with a lower positive amount. The smaller amount can make the fitted model place more weight on that zero count. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## When to change it

Adjust the amount when you want to test how strongly rare or unseen combinations should affect a prediction. Keep the binarising threshold fixed so it does not change the counts between runs.
