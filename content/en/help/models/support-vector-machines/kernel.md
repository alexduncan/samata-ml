---
docType: hyperparameter
title: "Kernel"
description: "Choose how a support vector classifier compares rows and shapes its boundary."
option: kernel
models:
  - support-vector-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

A kernel is the rule a support vector classifier uses to compare two rows. It helps determine whether the model can follow a straight or curved boundary between classes.

## What it does

Use :ui[Kernel] to choose a comparison rule. The table shows which controls apply to each choice. A radial basis function (RBF) kernel lets nearby examples influence small regions, while a linear kernel gives a straight boundary between a pair of classes. [Practical guide to support vector classification](https://www.csie.ntu.edu.tw/~cjlin/papers/guide/guide.pdf)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, use petal length and width. Compare the linear and RBF kernels with the same inputs and training strategy. The curved approach can fit more flexible boundaries, including small regions that reflect quirks in the fitting rows.

## When to change it

Start with a linear kernel as a comparison if you expect a simple separation. If it leaves errors near a curved boundary, try RBF and look at the held-out scores.
