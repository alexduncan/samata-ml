---
docType: hyperparameter
title: "Weights"
description: "Choose whether all selected neighbours vote equally or closer rows count more."
option: weights
models:
  - k-neighbors-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

Weights control the influence of each selected neighbour when the model votes for a category. With distance weighting, a closer training row counts more.

## What it does

Use :ui[Weights] to choose how votes count. This setting changes the influence of a row after the distance metric has selected the nearby rows. [How nearest neighbours classify a row](https://scikit-learn.org/stable/modules/neighbors.html#nearest-neighbors-classification)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, use the same distance metric and count of neighbours for two fits. A test flower may lie close to one flower of its own species and farther from several of another species. Equal votes favour the larger group. Distance weights can shift the result towards the closest examples.

## When to change it

Try greater influence for close neighbours when your training examples vary in how near they are to each test case. One unusual close row can then matter a lot, so compare scores on held-out flowers.
