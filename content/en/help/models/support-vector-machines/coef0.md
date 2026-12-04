---
docType: hyperparameter
title: "Independent term"
description: "Change the constant that shifts the polynomial or sigmoid kernel."
option: coef0
models:
  - support-vector-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

The independent term is a constant the kernel adds when it compares two rows. A different constant changes how some kernels turn the measurements into similarity scores.

## What it does

Use :ui[Independent term] with a kernel that supports it, as listed in the [Kernel notes](/help/models/support-vector-machines/kernel). In a polynomial kernel the constant helps determine the influence of simpler terms relative to more complex combinations of features. [Support vector machines and probability estimation](https://www.csie.ntu.edu.tw/~cjlin/papers/libsvm.pdf)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, change the independent term between two fits with the polynomial kernel. Leave the degree, gamma and training strategy fixed. Even with the same degree, the two fits can draw different boundaries between flowers.

## When to change it

Keep the preset if you are comparing kernels for the first time. Change this term only while testing a compatible kernel, and use the held-out results to decide whether it helps.
