---
docType: model-family
title: Neural networks
description: See how networks combine simple signals and why their predictions are harder to explain.
---

A neural network learns by passing numbers through layers of small units. Those units can work together to pick up patterns that a model with a simple rule might miss.

## How these models learn

Each unit gives its inputs different weights, then uses a rule to change the combined score. During training, the network adjusts those weights to reduce its mistakes. A hidden layer sits between the data you supply and the prediction the model makes.

## Models in this family

::children[model]

Samata includes the Multi-layer Perceptron (MLP) classifier for predicting categories.

## Settings these models share

::children[hyperparameter]

## Strengths and limitations

Layers can combine several small signals to learn a more complex pattern. More layers alone give you no guarantee of better predictions on new data.

Neural networks are harder to inspect than the other model families in Samata. A decision tree gives you a path of questions to follow. In a neural network, many weights and units contribute to each answer, so a good score gives you little insight into how it reached a particular prediction.

## When to use them

If you need to explain individual predictions, start with a decision tree. To compare the two approaches, train both on the Iris Flower Species sample with the same input columns and training split. Compare performance on rows held back from training, then see how easy it is to explain each model's choices.
