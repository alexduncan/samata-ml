---
docType: hyperparameter
title: "Learn class priors"
description: "Choose whether training class frequencies set the starting chances."
option: fitPrior
models:
  - multinomial-nb
surfaces:
  - src/features/models/model-option-copy.ts
---

Class priors express the model’s starting chances before it looks at any event counts. You can learn them from the fitting rows or start every class equally.

## What it does

Use :ui[Learn class priors] to choose. Learned priors give an initially common class more weight, while the feature counts can still favour the other class. [Naive Bayes assumptions and variants](https://scikit-learn.org/stable/modules/naive_bayes.html)

## Settings at a glance

::option-facts

## How it changes the model

Use `campaign` and `previous`, the two call-count columns in Bank Telemarketing Term Deposit, with `y` as the target. Leave out `duration` and all other features. Compare the two ways of choosing priors. Most recorded contacts did not lead to a subscription, so changing the starting chances can affect the balance of mistakes.

Treat this as a retrospective teaching exercise. The bank chose whom to call and may have called a person more than once. The sample gives you no basis for deciding whom to target. [Bank Marketing dataset description](https://archive.ics.uci.edu/dataset/222/bank+marketing)

## When to change it

Try the alternative when a fitted class frequency mostly reflects the choices made in collecting the sample. Compare how often the model misses each class in the held-out results.
