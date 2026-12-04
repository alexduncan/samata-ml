---
docType: concept
title: Multiclass strategies
description: See how classifiers learn to choose among three or more answers.
summary: Multiclass classification chooses from three or more answers. A classifier can learn about all classes together or combine answers from several smaller problems.
order: 40
terms: [multiclass strategies, one-vs-rest, one-vs-one]
surfaces:
  - src/features/results/app-model-results.ts
---

Multiclass classification chooses from three or more possible answers, such as a flower’s species. Classifiers can learn this choice in one model or build it from several two-class problems.

## The idea

A classifier with native multiclass support can learn about all the classes together. With **one-vs-rest**, a classifier learns to recognise each class against all the others. With **one-vs-one**, it learns to tell each pair of classes apart, then combines the pairwise decisions. The number of pairs grows as you add classes. [How strategies handle multiple classes](https://scikit-learn.org/stable/modules/multiclass.html)

## An example

In Iris Flower Species, use petal length and petal width to predict `class`. Think about three different pairwise questions, such as whether a flower belongs to Iris setosa or Iris versicolor. Now think about comparing Iris setosa with the other two species together. Either approach must still give one answer per flower. Train a decision tree and open :ui[Class Predictions] to see the counts of held-out flowers by actual and predicted species. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## Where it matters

Read the [model settings](/help/configure-model) to see how your classifier handles more than two classes. Use [the held-out class results](/help/metrics/understanding-results) to inspect which species it confuses. One model can learn patterns for many classes and still struggle to separate a particular pair.
