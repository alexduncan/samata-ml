---
docType: hyperparameter
title: "Minimum impurity decrease"
description: "Require a split to make the groups sufficiently less mixed before the tree keeps it."
option: minImpurityDecrease
models:
  - decision-tree-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

Minimum impurity decrease tells a tree how much a question must improve its groups. This can prevent splits that make only a small difference.

## What it does

Use :ui[Minimum impurity decrease] to raise or lower the bar for a split. The method that scores the split determines how it measures the mix of species in the groups. [Decision tree algorithm and trade-offs](https://scikit-learn.org/stable/modules/tree.html)

## Settings at a glance

::option-facts

## How it changes the model

In Iris Flower Species, a question about short petals may separate one species well. Later questions can have a smaller effect if their groups stay mixed. Raising this setting can keep the first large change and screen out some later changes that add complexity.

## When to change it

Raise the threshold a little if the tree keeps splitting for small gains and you want simpler rules. If the held-out results worsen, the discarded questions may have captured useful distinctions.
