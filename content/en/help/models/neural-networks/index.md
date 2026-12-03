---
docType: model-family
title: Neural networks
description: See how networks combine simple signals and why their predictions are harder to explain.
---

A neural network learns by passing numbers through layers of small units. Those units can work together to pick up patterns that a model with a simple rule might miss.

## How these models learn

A hidden layer sits between the data you supply and the prediction the model makes. A unit combines its inputs using weights, adds a learned offset, and transforms the result using its [activation function](/help/models/neural-networks/activation). During training, the network adjusts the weights and offsets to improve its predictions. See the [dense-layer reference](https://keras.io/api/layers/core_layers/dense/) for the calculation.

## Models in this family

::children[model]

Choose a Multi-layer Perceptron (MLP) classifier to predict a category, such as a flower’s species, from measurements. Its [activation setting](/help/models/neural-networks/activation) controls how signals pass through its hidden layers.

## Settings these models share

::children[hyperparameter]

## Strengths and limitations

Layers can combine several small signals to learn a more complex pattern. More layers alone give you no guarantee of better predictions on new data.

A decision tree reaches a prediction through a path of questions. In a neural network, many weights and units contribute to each answer, so you have more interactions to account for when explaining an individual prediction. Use held-out scores to judge how well the model predicts on other rows. [Decision tree strengths and limitations](https://scikit-learn.org/stable/modules/tree.html)

## When to use them

If you need to explain individual predictions, start with a decision tree. To compare the two approaches, train a decision tree and a neural network on the Iris Flower Species sample. Use the same input columns and [training strategy](/help/training-setup) for both, then compare their scores on rows held back from training. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)
