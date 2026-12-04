---
docType: hyperparameter
title: "Minimum samples to split"
description: "Set how large a group must be before a decision tree can ask it another question."
option: minSamplesSplit
models:
  - decision-tree-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

Minimum samples to split is a requirement on the group before a split. It gives the tree a reason to stop dividing small groups.

## What it does

Use :ui[Minimum samples to split] to restrict which groups may be divided. Minimum samples per leaf sets a separate requirement on the sizes of the groups after the split. [Decision tree algorithm and trade-offs](https://scikit-learn.org/stable/modules/tree.html)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, a group left after an early petal question may contain a mix of species. A higher minimum can stop the tree asking another question if that group has too few training rows. More rows in the dataset alone give you no guarantee that a given branch has enough rows.

## When to change it

Try a higher minimum if you want to stop the tree refining small groups. If you also want to prevent an uneven split from creating a tiny group, adjust [Minimum samples per leaf](/help/models/decision-trees/min-samples-leaf).
