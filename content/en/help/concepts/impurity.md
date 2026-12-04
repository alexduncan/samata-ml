---
docType: concept
title: Impurity
description: See how a decision tree checks whether a question makes the answer groups less mixed.
summary: Impurity measures how mixed the possible answers are in a group of rows.
order: 35
terms: [impurity]
surfaces:
  - src/features/models/model-option-copy.ts
---

Impurity measures how mixed the answers are in a group of rows. A decision tree uses it to find a question that separates that group into clearer groups.

## The idea

A group with only one answer is pure. A group with several answers in similar numbers has more impurity. When a tree tries a question, it checks the mixture in both new groups and takes account of their sizes. That way, a tiny pure group does little to improve a split if the large group stays mixed. [How a tree scores a proposed split](https://scikit-learn.org/stable/modules/tree.html#classification-criteria)

## An example

Load Iris Flower Species and look at the three species in `class`. Imagine grouping flowers by whether their `petal length` is below two centimetres. The short group contains only `Iris-setosa`, while the longer group contains two species. Train a decision tree with petal length and petal width as features and check the class counts. A useful first question can leave more work for later questions. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## Where it matters

The :ui[Criterion] chooses how the decision tree scores proposed splits. Read the [decision-tree settings](/help/configure-model) to see how you can limit the size of the tree. Low impurity on training rows tells you how well the tree separated those rows. Check your [held-out results](/help/metrics/understanding-results) to see whether the questions also help with new rows.
