---
docType: model-family
title: Naive Bayes
description: See how Naive Bayes combines different types of evidence with starting class chances.
---

Naive Bayes models combine simple estimates of how likely your inputs are within each class. The kind of evidence you have helps you choose the variant that fits your data.

## How these models learn

Each model learns from labels and the feature values that occur with them. It combines the starting chance of each class with its estimates for the observed inputs. The word naive refers to its assumption that once you know a row’s class, the input measurements are independent. [Naive Bayes assumptions and variants](https://scikit-learn.org/stable/modules/naive_bayes.html)

## Models in this family

::children[model]

## Strengths and limitations

You can start with simple data requirements: Gaussian models use continuous measurements, Bernoulli models use two-state indicators, and Multinomial models use counts. If two features carry much the same information, the model can give their combined evidence too much weight. Check held-out results before relying on its predicted chances. [Naive Bayes assumptions and variants](https://scikit-learn.org/stable/modules/naive_bayes.html)

## When to use them

In Iris Flower Species, start with Gaussian Naive Bayes for petal length and width. A Bernoulli model would use a distinction like longer or shorter than a cutoff, losing exact length. A Multinomial model would suit counts of discrete events rather than flower measurements. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)
