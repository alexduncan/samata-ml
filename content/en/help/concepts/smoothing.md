---
docType: concept
title: Smoothing
description: See why naive Bayes can soften an estimate based on few observations or measurements with little spread.
summary: Smoothing keeps estimates based on training rows from becoming too extreme when evidence is limited.
order: 33
terms: [variance smoothing, count smoothing]
surfaces:
  - src/features/models/model-option-copy.ts
---

Smoothing helps a model avoid extreme estimates when it has little evidence. Different naive Bayes models smooth the quantities they learn from counts or measurements.

## The idea

A count model may see no examples of a feature in one class. Count smoothing assigns that combination some chance because it could still occur in new rows. Gaussian naive Bayes uses variance to describe how much a measurement varies within a class. Variance smoothing increases that estimate by a small amount. This steadies the calculation when all the measurements for one class are nearly the same. Strong smoothing can blur real differences. [Count and Gaussian naive Bayes models](https://scikit-learn.org/stable/modules/naive_bayes.html)

## An example

Load Iris Flower Species and use petal width and petal length to predict `class` with Gaussian naive Bayes. Train again with a different :ui[Variance smoothing] value and the same strategy. Compare held-out class errors. Think about a species whose petal widths cluster close together. A wider estimate gives somewhat unusual widths more room to fit that species. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris) [Variance smoothing in Gaussian naive Bayes](https://scikit-learn.org/stable/modules/generated/sklearn.naive_bayes.GaussianNB.html)

## Where it matters

Read the [model settings](/help/configure-model) to see which quantity your classifier smooths. Smoothing changes a fitted estimate. If the underlying measurements are empty or invalid, [inspect the data](/help/inspect-data) to understand the missing values separately.
