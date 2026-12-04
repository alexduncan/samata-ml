---
docType: hyperparameter
title: "Distance metric"
description: "Choose how differences between measurements decide which rows are neighbours."
option: metric
models:
  - k-neighbors-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

A distance metric turns the differences between two rows into one number. Changing it can change which training rows are closest and get to vote.

## What it does

Use :ui[Distance metric] to select the rule. One way to picture the choices is to compare walking around a corner with taking a straight route. The two measurements can favour different neighbours, even if they agree for rows that differ in just one coordinate. [Nearest neighbours and distance](https://scikit-learn.org/stable/modules/neighbors.html)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, use petal length and petal width. Train once with the Euclidean metric and once with the Manhattan metric, with the same number of neighbours. If one nearby flower differs mostly in length and another in both length and width, the rankings can change.

## When to change it

Try changing the metric if the first model confuses similar species. Hold the input columns, training strategy and count of neighbours fixed so you can look for a change due to the metric.
