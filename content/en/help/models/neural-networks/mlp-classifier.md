---
docType: model
title: Multi-layer Perceptron
description: Train a network that combines measurements across layers to predict a category.
---

A Multi-layer Perceptron (MLP) is a [neural network](/help/models/neural-networks) that combines inputs through layers of small units. You can try it when a simple scoring rule misses useful patterns.

## What it does

On Iris Flower Species, choose `class` as the target and use the petal and sepal measurements as inputs. The network learns to distinguish the species by combining signals from the measurements. Keep the same columns and [training strategy](/help/training-setup) when comparing it with a decision tree. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## How it makes predictions

Each hidden layer turns the signals it receives into new ones. A unit combines its inputs with learned weights and an offset, then applies its [activation function](/help/models/neural-networks/activation). The final layer uses the combined signals to produce scores for the categories. [Training with backpropagation](https://developers.google.com/machine-learning/crash-course/neural-networks/backpropagation)

## Settings

::model-settings

## Strengths and limitations

You can vary how many units and layers participate in the fit. A larger network can learn more complex relationships, but this can let it learn quirks in a small set of examples. Give the held-out results more weight than the sheer number of layers. [Overfitting and model complexity](https://developers.google.com/machine-learning/crash-course/overfitting)

## When to choose it

Try a network when a simpler model leaves errors that seem related to combinations of inputs. Use the same evaluation for both models. If you need to explain each prediction by following a short sequence of questions, compare a small decision tree.
