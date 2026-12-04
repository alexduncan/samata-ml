---
docType: hyperparameter
title: "Binarise"
description: "Turn inputs into on or off values for Bernoulli Naive Bayes."
option: binarize
models:
  - bernoulli-nb
surfaces:
  - src/features/models/model-option-copy.ts
---

Binarising divides inputs into two states using a threshold. Bernoulli Naive Bayes learns from those states, so making a distinction between the states can matter more than keeping the exact measurements.

## What it does

Use :ui[Binarise] to set a cutoff for the inputs. The setting is shared across the column or columns you use. Disabling it is appropriate when the values reaching the model are already binary. [Naive Bayes assumptions and variants](https://scikit-learn.org/stable/modules/naive_bayes.html)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, use `class` as the target and only petal length as the input. Try two cutoffs inside the range of petal lengths supplied to the model. A flower near the first cutoff can change state when you move to the second. Much longer petals and slightly longer petals count alike if both are on the same side. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## When to change it

Use a cutoff you can explain. If differences in exact length matter, compare [Gaussian Naive Bayes](/help/models/naive-bayes/gaussian-nb) on the same measurements.
