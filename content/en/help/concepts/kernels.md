---
docType: concept
title: Kernels
description: Learn how a kernel affects the shape of the boundary a support vector classifier can learn.
summary: A kernel compares input rows in a way that determines the boundaries a support vector classifier can draw.
order: 34
terms: [kernel, kernels]
surfaces:
  - src/features/models/model-option-copy.ts
---

A kernel is a way for a support vector classifier to compare input rows. The comparison affects the kinds of boundaries the model can draw between classes.

## The idea

A linear kernel can draw a straight boundary between two classes when you plot two features. A radial basis function (RBF) kernel gives nearby rows more influence, so the boundary can bend around groups. A curved boundary can fit useful patterns that a straight boundary misses. It can also follow details that occur only in the training rows. [Kernel functions and boundary shape](https://scikit-learn.org/stable/modules/svm.html#kernel-functions)

## An example

Load Iris Flower Species and predict `class` from petal length and petal width. Train two support vector classifiers with the same features and held-out strategy. Use a linear :ui[Kernel] for one and a radial basis function (RBF) kernel for the other. Compare the errors between Iris versicolor and Iris virginica, whose measurements overlap. Either boundary can make mistakes on flowers near that overlap. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## Where it matters

Look at the [model settings](/help/configure-model) to see which controls Samata shows for the selected kernel. Choose a boundary by checking [comparable held-out evidence](/help/metrics/comparing-models). Extra flexibility helps when it captures a pattern that persists in new rows.
