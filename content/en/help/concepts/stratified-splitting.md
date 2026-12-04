---
docType: concept
title: Stratified splitting
description: Learn why training and test groups should have similar shares of each class.
summary: Stratified splitting tries to keep each class’s share of rows similar across training and held-out groups.
order: 42
terms: [stratified, stratification]
surfaces:
  - src/features/models/app-model-builder-view.ts
  - src/features/results/app-model-results.ts
---

Stratified splitting aims to keep a similar mix of answers across training and held-out groups. This helps the model learn from each class and gives the evaluation examples of each class to check.

## The idea

If you divide rows at random, a small class can end up with very few examples in one group. Stratification uses the known answers when it assigns rows to groups. It tries to preserve each class’s share, so a less common class will still be less common in the new groups. With only a few examples in a class, there may be too few for the number of folds you want. [Stratified cross-validation](https://scikit-learn.org/stable/modules/cross_validation.html#cross-validation-iterators-with-stratification-based-on-class-labels)

## An example

Load Palmer Archipelago Penguins and predict `species` from bill length, bill depth and flipper length. Choose :ui[Cross-Validation] and check the fold matrix before training. After training, open :ui[Training Details] and compare the saved class mix with the held-out class counts in :ui[Class Predictions]. The pooled counts combine held-out rows from all folds. The smaller Chinstrap class still has fewer rows to evaluate. [Palmer Penguins dataset description](https://allisonhorst.github.io/palmerpenguins/)

## Where it matters

Use the [training strategy guide](/help/training-setup) to decide how to split your rows. A similar mix of classes helps you compare errors, and other kinds of overlap can still distort an evaluation. For example, two records about the same individual may belong together even when their labels would allow the records to go into different groups.
