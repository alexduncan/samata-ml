---
title: Sigmoid
docType: concept
description: See how the sigmoid turns any input into a value between zero and one.
summary: The sigmoid is an S-shaped function that turns any input into a value between zero and one.
terms: [logistic sigmoid]
order: 10
---

## The idea

The sigmoid maps any number to a value strictly between 0 and 1. Inputs far below zero give values near 0. Inputs far above zero give values near 1. An input of 0 gives 0.5.

## An example

![An S-shaped curve rises from near zero to near one and crosses 0.5 at an input of zero.](./sigmoid.svg "The curve rises fastest near the centre and flattens at both ends.")

At an input of −3 the output is about 0.05, at 0 it is 0.5, and at 3 it is about 0.95.

## Where it matters

A model can use this shape to keep a score on a 0 to 1 scale. The [activation setting](/help/models/neural-networks/activation) explains what changes when a neural network uses this function in its hidden layers.
