---
docType: concept
title: Random seed
description: Use the same starting point for random choices when you want to compare model settings.
summary: A random seed sets the starting point for a repeatable sequence of random choices.
order: 24
terms: [random seed]
surfaces:
  - src/features/models/model-option-copy.ts
---

A random seed sets the starting point for a repeatable sequence of random choices. Holding that starting point fixed makes it easier to see what changed when you adjust a model setting.

## The idea

Training can start with randomly chosen values. An evaluation can also use randomness to pick rows for testing. A seed lets the same process make those choices again when the data and setup stay the same. A different seed can lead to different choices. Comparing several starting points can show whether your result depends on a lucky run. [Controlling randomness in training and evaluation](https://scikit-learn.org/stable/common_pitfalls.html#controlling-randomness)

## An example

Load Iris Flower Species, set `class` as your target and choose the multi-layer perceptron. Enter a :ui[Random seed] in the model settings and train with both petal measurements. Use the same seed, features and strategy for a second run with a different hidden layer size. The two runs share the same starting seed, even though different layer sizes can need a different number of initial weights. Compare held-out scores across the two runs. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## Where it matters

Check your [model settings](/help/configure-model) for a seed you can change. That controls the model’s sequence of random choices. The [training strategy](/help/training-setup) controls the split into training and held-out rows. Keep both parts of the setup fixed when you want to see the effect of one setting.
