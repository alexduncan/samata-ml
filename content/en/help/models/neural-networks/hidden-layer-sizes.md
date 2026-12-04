---
docType: hyperparameter
title: "Hidden layers"
description: "Choose how many hidden layers your network uses and how wide they are."
option: hiddenLayerSizes
models:
  - mlp-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

Hidden layers sit between your inputs and the prediction. Each extra layer combines signals built by the layer before it.

## What it does

Each row in :ui[Hidden layers] describes one layer. Its value controls how many units process the signals at that stage. Each unit combines its inputs and changes the combined value using an [activation function](/help/models/neural-networks/activation). [Training with backpropagation](https://developers.google.com/machine-learning/crash-course/neural-networks/backpropagation)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, try reducing the size of a hidden layer while leaving its activation and the data split the same. A wider layer can learn more combinations of inputs, but on a small sample it can also spend capacity fitting quirks. Compare held-out scores to see which network works better for those rows.

## When to change it

Start with a small network on a small dataset. Add units or layers only if the held-out results give you a reason to compare models that can learn more complex patterns.
