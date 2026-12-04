---
docType: hyperparameter
title: "Solver"
description: "Choose how the network updates its weights during training."
option: solver
models:
  - mlp-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

The solver is the method that searches for better weights. Different fitting methods can reach different results in the same number of rounds.

## What it does

Use :ui[Solver] to see the methods that Samata offers for this network. Both use a measure of how changing weights affects the training error. The available controls and the treatment of step size differ. [Training with backpropagation](https://developers.google.com/machine-learning/crash-course/neural-networks/backpropagation)

## Settings at a glance

::option-facts

## How it changes the model

Start with the preset on Iris Flower Species. Train with a second solver while keeping your inputs, network size, seed and training strategy fixed. Each method still fits the same kind of network. Look at the scores on held-out flowers and consider the time each fit took.

## When to change it

Try another solver if the preset fit is slow or the held-out results are weak. If you want to adjust the learning rate, use the method that exposes that control in the facts above.
