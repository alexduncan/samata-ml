---
docType: hyperparameter
title: "Gamma"
description: "Control how quickly row influence drops off for a radial basis function kernel."
option: gamma
models:
  - support-vector-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

Gamma changes the scale on which some kernels compare training rows. With a radial basis function (RBF) kernel, it controls how narrowly the influence of a row is concentrated.

## What it does

Use :ui[Gamma] to choose one of the ways to set its value. The generated facts show how the data-based values differ. When you use an RBF kernel, a larger gamma can make each row matter mostly to very similar rows. [Practical guide to support vector classification](https://www.csie.ntu.edu.tw/~cjlin/papers/guide/guide.pdf)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, use petal length and width with the same RBF kernel, `C` and training strategy for both runs. Choose :ui[Value] and compare 0.1 with 1. The larger value can separate tighter groups and can also draw small regions around unusual training flowers.

## When to change it

Change gamma if you want to test how local the RBF boundary should be. Keep the other settings and training strategy fixed and compare the held-out scores.
