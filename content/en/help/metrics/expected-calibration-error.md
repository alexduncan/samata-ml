---
docType: metric
title: Expected calibration error
description: Understand the gap between predicted chances and observed outcomes.
order: 3
---

# Expected calibration error

Expected calibration error (ECE) summarises how closely predicted chances match observed outcomes. It helps you examine whether the model's confidence is consistent with the held-out evidence.

## What it measures

Predictions are grouped by their predicted probabilities. For a binary target, compare the average predicted chance of the positive class with the share actually belonging to that class in each non-empty group. For more than two classes, compare the average confidence in the top predicted class with the share of correct predictions. ECE averages the size of those gaps, giving larger groups more weight.

## How to read it

Lower values indicate smaller average gaps. Imagine an Iris model assigns 80% confidence to a group of predictions and gets 70% of them right: that group's gap is 10 percentage points. Other groups also contribute to ECE.

## Watch out for

A low ECE does not guarantee accurate predictions or good calibration in every group. The result depends on the grouping and the held-out sample; small groups can be noisy. It uses held-out test rows for One-Shot and pooled held-out predictions for Cross-Validation. Probability estimates and suitable held-out evidence are needed.
