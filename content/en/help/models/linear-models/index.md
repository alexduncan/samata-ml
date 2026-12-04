---
docType: model-family
title: Linear models
description: Learn how linear models combine your measurements into scores for each category.
---

Linear models multiply each input by a learned weight and add the results. This gives you a simple starting point for predicting categories from measurements.

## How these models learn

During training, the model adjusts its weights and, if enabled, a baseline called the intercept. The model uses the combined score to make a prediction. A weight describes how a change in one input affects that score while the other inputs stay the same. It gives you no evidence that one measurement causes the outcome. [Statistical learning, chapters 3 and 4](https://www.statlearning.com/)

## Models in this family

::children[model]

## Settings these models share

::children[hyperparameter]

## Strengths and limitations

With two numeric inputs, a linear classifier can separate regions along straight lines. This can make the fitted rule easier to reason about. A straight line can miss groups that curve around each other. [Statistical learning, chapter 4](https://www.statlearning.com/)

## When to use them

Start here to establish a simple comparison point. On Iris Flower Species, train with petal length and petal width, then try the same two inputs with a decision tree. Keep the [training strategy](/help/training-setup) the same and compare the results on held-out flowers. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)
