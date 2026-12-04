---
docType: hyperparameter
title: "Minimum samples per leaf"
description: "Require each final group in a decision tree to contain enough training rows."
option: minSamplesLeaf
models:
  - decision-tree-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

A leaf is a final group of rows used to make predictions. This setting determines the smallest group a split may leave behind.

## What it does

Use :ui[Minimum samples per leaf] to set a floor for the size of each child group produced by a split. This can stop a question that leaves just a few unusual rows on one side. [Decision tree algorithm and trade-offs](https://scikit-learn.org/stable/modules/tree.html)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, raise the minimum and compare the results with your first tree. A question that separated a tiny group of flowers may lose its place because one side would be too small. The larger groups can make the model less sensitive to a few training examples, though they can also hide a useful small group.

## When to change it

Try raising it if the tree seems to rely on very small groups and has weak held-out scores. Keep the same inputs and training strategy for the comparison.
