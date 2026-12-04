---
docType: hyperparameter
title: "Random seed"
description: "Choose a repeatable starting point for the network’s random choices."
option: randomState
models:
  - mlp-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

A random seed starts the sequence of random choices the network makes. Holding it fixed helps you repeat a fit and compare settings fairly.

## What it does

Use :ui[Random seed] to control the network’s training randomness. The seed belongs to this model. Which rows you evaluate comes from the [training strategy](/help/training-setup).

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, keep the data, strategy and seed the same. Then change just the number of units in one layer and compare held-out scores. This gives you a controlled starting point for the two settings, even though differently sized networks use those random choices in different ways.

## When to change it

Fix the seed while you compare settings. To see whether a promising result depends on the network’s starting point, repeat with a different seed and the same setup. Changing the seed alone gives you no reason to expect the new result to be better.
