---
docType: hyperparameter
title: "Polynomial degree"
description: "Control how complex a boundary the polynomial kernel can represent."
option: degree
models:
  - support-vector-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

Polynomial degree controls the kinds of feature combinations a polynomial kernel can compare. A higher degree gives the model more ways to bend the boundary.

## What it does

Use :ui[Polynomial degree] with the polynomial kernel, as shown under [Kernel](/help/models/support-vector-machines/kernel). The degree changes the model’s capacity. It gives you no guarantee of better predictions. [Support vector machines and probability estimation](https://www.csie.ntu.edu.tw/~cjlin/papers/libsvm.pdf)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, use petal length and width and compare two degrees with the same polynomial kernel. A higher degree might describe more complicated bends between species. Those bends can also follow unusual training flowers too closely.

## When to change it

Try a lower degree when you want a simpler boundary or when more flexible fits fail to improve held-out results. Keep other settings constant during the comparison.
