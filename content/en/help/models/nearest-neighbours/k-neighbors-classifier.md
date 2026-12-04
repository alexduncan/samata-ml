---
docType: model
title: K-Nearest Neighbours Classifier
description: Predict the class of a row from a vote among its closest fitting examples.
---

A K-Nearest Neighbours classifier predicts a label by asking the closest examples to vote. The K in its name is the number of examples you give a vote.

## What it does

Try Iris Flower Species with `class` as the target and the two petal measurements as inputs. Each held-out flower receives a prediction from training flowers with similar measurements. The app's [training strategy](/help/training-setup) determines which rows are available for fitting and which are held out for scoring. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## How it makes predictions

The model measures the distance from the input row to the fitting rows. It selects the nearest ones and combines their labels. The distance rule decides who votes. The weighting rule decides how much each of those votes counts. [How nearest neighbours classify a row](https://scikit-learn.org/stable/modules/neighbors.html#nearest-neighbors-classification)

## Settings

::model-settings

## Strengths and limitations

The vote can follow a local pattern. With many unrelated inputs, the closest rows may be close for the wrong reasons. Samata keeps numeric measurements on their original scale during training. Even measurements in the same units can have different spreads, so look at your selected columns when interpreting distances. [Nearest neighbour guide](https://scikit-learn.org/stable/modules/neighbors.html)

## When to choose it

Try neighbours when you expect a new row to resemble known examples. Keep the same data split while you compare a small and a larger voting group. If the results depend too much on a few examples, try a wider group or compare a model with a single fitted rule.
