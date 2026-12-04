---
docType: hyperparameter
title: "Learn class priors"
description: "Use class frequencies or equal starting chances before each prediction."
option: fitPrior
models:
  - bernoulli-nb
surfaces:
  - src/features/models/model-option-copy.ts
---

A class prior is a starting chance for a category before the model looks at the input values. This setting controls whether the model learns those chances from the fitting rows.

## What it does

Use :ui[Learn class priors] to choose which starting chances to use. When you use fitted priors, a common species can start with more weight than a rarer one. The feature evidence still affects the prediction. [Naive Bayes assumptions and variants](https://scikit-learn.org/stable/modules/naive_bayes.html)

## Settings at a glance

::option-facts

## How it changes the model

For Palmer Archipelago Penguins, use `species` as the target and one bill measurement with a meaningful binarising cutoff. Compare learning class priors with treating the species equally before seeing the input. The counts in this teaching dataset reflect where and when penguins were sampled, so they cannot tell you the relative abundance across Antarctica. [Palmer Penguins sample and collection](https://journal.r-project.org/articles/RJ-2022-020/)

## When to change it

Try equal starting chances if the frequency of classes in the fitting sample should have less influence. Use each class’s held-out results to see what the choice does for rarer labels.
