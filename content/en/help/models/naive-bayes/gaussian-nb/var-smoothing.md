---
docType: hyperparameter
title: "Variance smoothing"
description: "Keep a narrow range of measurements from dominating a class estimate."
option: varSmoothing
models:
  - gaussian-nb
surfaces:
  - src/features/models/model-option-copy.ts
---

Variance smoothing adds a small allowance to the model’s estimate of spread. It helps when a measurement varies very little in one of the classes.

## What it does

Use :ui[Variance smoothing] to change that allowance. With a tiny estimated spread, a small distance from the middle can make a value look unlikely. A larger allowance can make such estimates less sharp. [Naive Bayes assumptions and variants](https://scikit-learn.org/stable/modules/naive_bayes.html)

## Settings at a glance

::option-facts

## How it changes the model

Train Gaussian Naive Bayes on Iris Flower Species with the four measurements and `class` as the target. Try a modest increase from the smoothing preset while holding the inputs and training strategy fixed. This can change the influence of a measurement whose values cluster tightly within one species. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## When to change it

Try increasing smoothing when scores or predicted chances appear sensitive to small differences in a narrowly spread measurement. Compare held-out predictions so that you can see if you have also smoothed away useful distinctions.
