---
docType: hyperparameter
title: "Criterion"
description: "Choose how a decision tree measures how well a question separates classes."
option: criterion
models:
  - decision-tree-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

The criterion is the scoring rule a decision tree uses to compare splits. A strong split reduces the mix of labels across the resulting groups taken together.

## What it does

Use :ui[Criterion] to choose how the tree measures how mixed the groups are. The table names each scoring rule. These rules compare candidate questions during training. [Decision tree classification criteria](https://scikit-learn.org/stable/modules/tree.html#classification-criteria)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, keep the same petal inputs and depth limit. Compare Gini impurity with information entropy and check the held-out errors. The two scoring rules can favour similar splits, though they can differ in how they rank candidates.

## When to change it

Try a different criterion after establishing a baseline. To find out whether the new scoring rule helps, hold depth, split-size settings and training strategy fixed.
