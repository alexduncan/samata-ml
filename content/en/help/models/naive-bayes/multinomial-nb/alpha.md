---
docType: hyperparameter
title: "Smoothing (alpha)"
description: "Choose how much to soften the influence of zero and rare feature counts."
option: alpha
models:
  - multinomial-nb
surfaces:
  - src/features/models/model-option-copy.ts
---

Smoothing gives each count feature a little weight even if the corresponding events never appear for a class in the fitting rows. It can stop one missing combination from overwhelming the other evidence.

## What it does

Use :ui[Smoothing (alpha)] to adjust the amount added to the counts. Increasing it makes very small training counts less decisive, while too much can hide useful differences. [Naive Bayes assumptions and variants](https://scikit-learn.org/stable/modules/naive_bayes.html)

## Settings at a glance

::option-facts

## How it changes the model

Use `campaign` and `previous`, the two call-count columns in Bank Telemarketing Term Deposit, with `y` as the target. Leave out `duration` and all other features. Compare the preset with a modest increase. If one class has few previous campaign contacts, the higher value can reduce the influence of that small count.

Treat this as a retrospective teaching exercise. The bank chose whom to call and may have called a person more than once. The sample gives you no basis for deciding whom to target. [Bank Marketing dataset description](https://archive.ics.uci.edu/dataset/222/bank+marketing)

## When to change it

Adjust the amount if rare event counts seem to drive the model’s decisions. Check metrics for each class with the same held-out split.
