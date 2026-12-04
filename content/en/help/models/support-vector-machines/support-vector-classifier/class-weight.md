---
docType: hyperparameter
title: "Class weights"
description: "Give classes different influence while the support vector model learns its boundary."
option: classWeight
models:
  - support-vector-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

Class weights change the cost of training errors by class. Balanced weighting can make errors on rare training labels matter more when the model chooses a boundary.

## What it does

Use :ui[Class weights] to compare equal weight per row with weight based on the number of examples in each class. Weighting changes the fit. It does not add examples or change how common the classes are in held-out data. [Support vector machines and probability estimation](https://www.csie.ntu.edu.tw/~cjlin/papers/libsvm.pdf)

## Settings at a glance

::option-facts

## How it changes the model

On Palmer Archipelago Penguins, use `species` and bill length and depth, leaving out `island` so the model cannot use an island shortcut. Compare the two weighting choices with the same training strategy. The smaller Chinstrap group may receive more influence, so also check how errors change for the other species. [Palmer Penguins sample and collection](https://journal.r-project.org/articles/RJ-2022-020/)

## When to change it

Try weighting when performance for a rarer class matters and the first model misses it often. Check per-class results on the same held-out examples before deciding that the trade-off helps.
