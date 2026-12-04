---
docType: hyperparameter
title: "Force smoothing"
description: "Choose whether very small smoothing values are kept or raised to a minimum."
option: forceAlpha
models:
  - multinomial-nb
surfaces:
  - src/features/models/model-option-copy.ts
---

Force smoothing decides whether Multinomial Naive Bayes honours the precise amount of smoothing you supply. Turning it off lets the model raise an extremely small value to prevent numerical problems.

## What it does

Use :ui[Force smoothing] with the [Smoothing setting](/help/models/naive-bayes/multinomial-nb/alpha). Its effect is confined to amounts at the bottom of the model’s usable range. [Naive Bayes assumptions and variants](https://scikit-learn.org/stable/modules/naive_bayes.html)

## Settings at a glance

::option-facts

## How it changes the model

Use `campaign` and `previous`, the two call-count columns in Bank Telemarketing Term Deposit, with `y` as the target. Leave out `duration` and all other features. Compare the toggle states at the same preset smoothing value. Both runs can fit the same counts because that amount already provides smoothing. The difference matters when a much smaller amount would bring an unseen event’s estimated weight close to zero.

Treat this as a retrospective teaching exercise. The bank chose whom to call and may have called a person more than once. The sample gives you no basis for deciding whom to target. [Bank Marketing dataset description](https://archive.ics.uci.edu/dataset/222/bank+marketing)

## When to change it

Keep the preset while learning how event counts influence predictions. If you experiment with tiny amounts, keep the same inputs and holdout and judge the effect on both classes.
