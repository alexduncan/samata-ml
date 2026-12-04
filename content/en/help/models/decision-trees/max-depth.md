---
docType: hyperparameter
title: "Maximum depth"
description: "Limit how many questions your decision tree can ask along one path."
option: maxDepth
models:
  - decision-tree-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

Maximum depth caps the length of a decision tree’s longest path. It limits how far the tree can refine a group using extra questions.

## What it does

Use :ui[Maximum depth] to limit the number of splits a row can pass through. The chosen cap is a maximum. Branches can finish earlier if other settings or the available rows limit their growth. [Decision tree algorithm and trade-offs](https://scikit-learn.org/stable/modules/tree.html)

## Settings at a glance

::option-facts

## How it changes the model

In Iris Flower Species, try a shallow tree that uses petal length and petal width. A few questions might separate flowers with short petals, while a deeper tree can ask further questions to separate the remaining species. Extra depth can also make room for rules that fit an unusual flower in the training rows.

## When to change it

Try a lower limit when you want a shorter rule or when the tree fits training examples much better than held-out examples. Compare trees under the same training strategy to see what the shorter paths cost you.
