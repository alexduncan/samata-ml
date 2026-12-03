---
docType: metric
title: Macro-F1
description: Understand the equally weighted average of class F1 scores.
order: 2
---

# Macro-F1

Macro-F1 summarises precision and recall across classes. It gives each class equal weight, so a common class cannot dominate the average just by having more rows.

## What it measures

Precision is the share of predictions for a class that are correct; recall is the share of that class's rows found. F1 combines those two shares and falls when either is low. Macro-F1 averages the class F1 scores.

## How to read it

Higher scores indicate a higher average class F1. Both precision and recall matter: a model can miss members of a class or label other rows as that class. Imagine an Iris model with F1 scores of 90%, 80% and 70% for its three species: its Macro-F1 is 80%.

## Watch out for

The average can hide a poor score for one class. Inspect the class-level results as well. Scores use held-out test rows for One-Shot and pooled held-out predictions for Cross-Validation; small samples can make them uncertain.
