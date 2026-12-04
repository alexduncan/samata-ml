---
docType: model
title: "Bernoulli Naive Bayes"
description: "Predict a category from inputs that record whether each feature is on or off."
---

Bernoulli Naive Bayes learns to classify rows from two-state inputs. It uses both the presence and the absence of a feature as evidence.

## What it does

In Iris Flower Species, use `class` and just petal length. Under [Binarise](/help/models/naive-bayes/bernoulli-nb/binarize), choose a cutoff inside the observed range so some flowers fall on each side. Use the held-out results to see how well species can be predicted from that one distinction. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## How it makes predictions

The model estimates how often a feature is on and off within each class. For each new row it combines those estimates and the class’s starting chance. The extent to which a petal falls above or below the cutoff has no further effect. [Naive Bayes assumptions and variants](https://scikit-learn.org/stable/modules/naive_bayes.html)

## Settings

::model-settings

## Strengths and limitations

You can reuse the same approach for actual yes-or-no attributes. Turning measured lengths into two states discards information, and related indicators can end up counting similar evidence more than once.

## When to choose it

Choose this model when the distinction you care about is inherently on or off. When precise petal measurements may carry useful information, compare [Gaussian Naive Bayes](/help/models/naive-bayes/gaussian-nb) with the same evaluation.
