---
docType: model
title: "Gaussian Naive Bayes"
description: "Predict a category using the typical values and spreads of numeric measurements."
---

Gaussian Naive Bayes estimates what a continuous measurement usually looks like for each possible class. It is a useful first comparison when your inputs are lengths, weights or other numeric measurements.

## What it does

Try Iris Flower Species with the four sepal and petal measurements and `class` as the target. The model learns how each measurement spreads out in each species. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## How it makes predictions

For each class, the model treats an input’s values as a bell-shaped spread. It combines the evidence from the measurements with the class’s starting chance to choose a label. A measurement that falls near the middle of one class’s spread can count as evidence for that class. [Naive Bayes assumptions and variants](https://scikit-learn.org/stable/modules/naive_bayes.html)

## Settings

::model-settings

## Strengths and limitations

The model can use the size of each difference between measurements, while separate estimates for related measurements can overstate their combined evidence. A narrow spread can also give small changes a large influence.

## When to choose it

Start here with measurements that cluster around a typical value for each class. Check scores on held-out examples with the same [training strategy](/help/training-setup). If a measurement alone can divide groups along clear cutoffs, compare a decision tree.
