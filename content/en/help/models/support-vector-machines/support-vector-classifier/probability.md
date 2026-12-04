---
docType: hyperparameter
title: "Probability estimates"
description: "Ask the support vector classifier to estimate a chance for each possible label."
option: probability
models:
  - support-vector-classifier
surfaces:
  - src/features/models/model-option-copy.ts
  - src/features/results/app-model-results.ts
---

Probability estimates add a chance for each class to the classifier’s output. This can help you study how certain the model appears, with extra fitting time.

## What it does

Enable :ui[Probability estimates] when you want a chance for each label in addition to the predicted class. An estimate can be overconfident, so use held-out examples to see how reported confidence lines up with what actually happens. [Support vector machines and probability estimation](https://www.csie.ntu.edu.tw/~cjlin/papers/libsvm.pdf)

## Settings at a glance

::option-facts

## How it changes the model

On Iris Flower Species, compare two fits with the same inputs, kernel and training strategy, changing only this option. Look for [expected calibration error](/help/metrics/expected-calibration-error) in :ui[Calibration]. For the three Iris species, the chart compares the model’s confidence in its chosen class with how often that prediction was correct. Probability estimates add work during fitting and give you more information about confidence.

## When to change it

Leave the option off if you only need the labels. Turn it on when you want to inspect chances and can allow extra training time.
