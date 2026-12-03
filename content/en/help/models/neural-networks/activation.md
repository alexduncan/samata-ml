---
docType: hyperparameter
title: Activation function
description: See how an activation function changes what a neural network can learn.
option: activation
models:
  - mlp-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

The :ui[Activation function] setting changes how each unit in a neural network passes a signal to the next layer. A rule that bends or cuts off a signal can help the network learn patterns that a straight-line model misses.

## What it does

Inside a [Multi-layer Perceptron (MLP)](/help/models/neural-networks), each unit in a hidden layer works in two steps.

1. **Combine the inputs.** The unit multiplies each incoming number by its learned weight and adds the results to form a raw score.
2. **Apply the activation function.** The unit uses that rule to pass the score through, bend it or cut it off before sending its output on.

![Three weighted inputs combine into one raw score, then the activation function changes that score before it goes to the next layer.](./mlp-activation-function.svg "The activation function acts on the combined score of each unit.")

### Why this step matters

Multiplying and adding numbers can describe straight-line patterns. Adding more layers of those operations still gives you a straight-line relationship. An activation that bends the signal gives the layers pieces they can combine to learn curves and interactions between inputs.

## Settings at a glance

::option-facts

## How it changes the model

Each choice gives the unit a different rule for turning its raw score into an output.

### `identity` keeps the score

Whatever number goes in comes straight back out. Use this choice to test whether a straight-line relationship is enough for your data. Hidden layers that all keep their scores unchanged cannot add a bend.

![The line rises through the origin with equal input and output values.](./mlp-activation-identity.svg "With identity, an input of zero gives zero and every other input also stays the same.")

### `logistic` flattens at both ends

::concept[sigmoid]

This sigmoid turns negative scores into values near zero and positive scores into values near one as the scores get further from zero. When a score sits in a flat part of the curve, a small change in weight barely changes the output, which can slow training.

![The curve approaches zero on the left and one on the right, with an output of one half at zero.](./mlp-activation-logistic.svg "Logistic gives the largest change in output near the middle of the curve.")

:::details[Mathematical detail]

For a raw score `z`, the activation is `1 / (1 + exp(−z))`. Take the exponential of the negative score, add one, then divide one by that total.

:::

### `tanh` keeps the sign

The hyperbolic tangent maps zero to zero. It gives negative scores negative outputs and positive scores positive outputs. Outputs flatten near either end, so extreme scores can still slow training.

![The curve approaches minus one on the left, passes through zero, and approaches one on the right.](./mlp-activation-tanh.svg "The hyperbolic tangent gives bounded outputs on both sides of zero.")

### `relu` cuts off negative scores

The rectified linear unit (ReLU) gives zero for negative scores and passes positive scores straight through. Its positive side keeps a steady slope. A unit that only sees negative scores may stop learning because its output stays flat.

![The curve stays flat at zero for negative inputs, then rises in a straight line for positive inputs.](./mlp-activation-relu.svg "ReLU gives a unit no change in output while its score stays below zero.")

## When to change it

Start with the preset and change one setting at a time. Try `tanh` if you want to test a smooth response around zero. Use `logistic` to compare a smooth response with only positive outputs. Try `identity` to see whether adding a bend makes a difference.

Load the Iris Flower Species sample and set `class` as the target. Train two MLP classifiers using the same features and training split. Keep the preset in one model and choose `identity` in the other. Compare scores on the held-out rows. If the scores are close on that split, try another split before drawing a conclusion about the dataset.
