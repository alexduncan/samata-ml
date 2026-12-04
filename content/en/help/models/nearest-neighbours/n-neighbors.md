---
docType: hyperparameter
title: "Number of neighbours"
description: "Choose how many of the closest fitting rows get a vote in each prediction."
option: nNeighbors
models:
  - k-neighbors-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

The number of neighbours is the size of the voting group. A smaller group reflects very local patterns, while a larger one draws on a wider region.

## What it does

Use :ui[Number of neighbours] to set the group size. The votes come from the rows used to fit the model for that prediction. The app can show a range based on the data available, but you must leave enough rows in each fitting split for the count you choose. [How nearest neighbours classify a row](https://scikit-learn.org/stable/modules/neighbors.html#nearest-neighbors-classification)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, compare groups of three and seven with the same inputs and training strategy. A smaller group can pick up a tight group of flowers. A larger group can dilute the effect of one unusual training flower, but it can also draw in flowers of another species.

## When to change it

Try a wider group if predictions appear sensitive to a few training rows. Use a smaller count if a wider group seems to overlook small groups that the measurements distinguish.
