---
docType: model-family
title: Nearest neighbours
description: See how models use the most similar rows to make a local prediction.
---

Nearest neighbours models predict by finding examples that are similar to the row you supply. They let you turn an idea of which rows count as close into a classification rule.

## How these models learn

The fitting rows become examples the model can consult. When you ask for a prediction, the model measures the distance to those examples in its input space. The selected neighbours get to vote for the label. [How nearest neighbours classify a row](https://scikit-learn.org/stable/modules/neighbors.html#nearest-neighbors-classification)

## Models in this family

::children[model]

## Settings these models share

::children[hyperparameter]

## Strengths and limitations

Local votes can pick up groups with irregular boundaries. The rule depends on the columns and scales used to measure a distance. Adding a measurement that carries little information can make the closest rows less relevant. [Nearest neighbour strengths and limitations](https://scikit-learn.org/stable/modules/neighbors.html)

## When to use them

Try this family when rows with similar measurements tend to share a label. For Iris Flower Species, begin with petal length and width, then compare with all four measurements using the same [training strategy](/help/training-setup). Look at how the held-out results change when the neighbours depend on different measurements. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)
