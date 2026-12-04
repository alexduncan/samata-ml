---
docType: concept
title: Distance metrics
description: Learn how ways of measuring closeness affect which rows a nearest-neighbours model uses.
summary: A distance metric gives a number for how different two rows are. The choice can change which training rows are nearest.
order: 31
terms: [distance metric, Manhattan distance, Euclidean distance]
surfaces:
  - src/features/models/model-option-copy.ts
---

A distance metric measures how different two rows are. A nearest-neighbours model uses that measure to choose whose answers count towards a prediction.

## The idea

If you draw two rows as points, Euclidean distance measures the straight line between them. Manhattan distance adds the differences along the individual axes, like travelling along the streets of a grid. The two distances can order pairs of points differently. The size of each input difference matters too. If one input varies across much larger numbers, it can have more influence unless the inputs are put on comparable scales. [Distance in nearest-neighbour classification](https://scikit-learn.org/stable/modules/neighbors.html#classification)

## An example

In Iris Flower Species, use petal length and petal width to predict `class`. Train two nearest-neighbours classifiers with the same neighbour count and strategy. Change only :ui[Distance metric], keeping the same set of training and held-out rows. Read the Iris versicolor and Iris virginica errors in the results. Those species overlap in their measurements, so changing the distance can change which rows vote on a borderline flower. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## Where it matters

Read the [nearest-neighbour settings](/help/configure-model) before changing the distance. A metric can be useful for one set of features and less useful for another. Use the same features and [evaluation method](/help/training-setup) to compare the effect of your choice.
