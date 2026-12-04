---
docType: model
title: Decision Tree Classifier
description: Predict a category by following a sequence of questions about a row.
---

A Decision Tree Classifier predicts a category by following questions about your inputs. It gives you a simple approach to try when a few measurements could separate groups.

## What it does

Use the Iris Flower Species sample with `class` as the target and petal length and petal width as inputs. A question such as whether the petal is shorter than a given length can put flowers with similar species labels into the same group. The fitted tree chooses the measurements and cut points from the training rows. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## How it makes predictions

A new row starts at the top. Each answer sends it down one branch until it reaches a final group called a leaf. The classifier uses the training labels in that leaf to decide which class to predict. [Decision tree algorithm and trade-offs](https://scikit-learn.org/stable/modules/tree.html)

## Settings

::model-settings

## Strengths and limitations

A short sequence of questions can be easy to explain. More questions let the tree make distinctions within a group, but they can also make it sensitive to a few training rows. A perfect fit to the training flowers gives you no guarantee of better predictions for unseen flowers. [Decision tree algorithm and trade-offs](https://scikit-learn.org/stable/modules/tree.html)

## When to choose it

Start with a tree when you want to test rules based on a few direct questions. Try limiting its depth if it grows many branches. Compare the held-out scores with a simpler tree or a model that uses a different approach, such as a [neural network](/help/models/neural-networks).
