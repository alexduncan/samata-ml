---
docType: metric
title: Balanced accuracy
description: Understand how balanced accuracy gives each class equal weight.
order: 1
---

# Balanced accuracy

Balanced accuracy summarises how well a classifier finds each class. It gives each class equal weight, even when some classes have more rows than others.

## What it measures

For each class, find the share of its rows the model predicted correctly. Balanced accuracy is the average of those shares. Results use held-out rows: a test split for One-Shot, or pooled held-out predictions for Cross-Validation.

## How to read it

Higher values mean a higher average share found across classes; an increase can hide a decrease for one class. For example, imagine an Iris model finds 9 of 10 rows of one species, 7 of 10 of another and 8 of 10 of the third. The average of those three shares is 80%.

## Watch out for

A high score does not show which classes were missed or how reliable predicted probabilities are. Look at the class-level results too. A small held-out sample can make the score uncertain.
