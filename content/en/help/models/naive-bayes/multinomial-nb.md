---
docType: model
title: "Multinomial Naive Bayes"
description: "Predict a category from features that count how often events occur."
---

Multinomial Naive Bayes learns from counts of events. It uses repeated occurrences as evidence for the classes you want to predict.

## What it does

Use `campaign` and `previous`, the two call-count columns in Bank Telemarketing Term Deposit, with `y` as the target. Leave out `duration` and all other features. Compare results for recorded subscriptions in the sample. Keep this as a retrospective teaching exercise. The bank chose whom to call and may have called a person more than once. The sample gives you no basis for deciding whom to target. [Bank Marketing dataset description](https://archive.ics.uci.edu/dataset/222/bank+marketing)

## How it makes predictions

For each class, the model learns how its event counts are distributed across the input features. A new row contributes more evidence from a feature when it records more events of that kind. The model combines this with its starting chances for the classes. [Naive Bayes assumptions and variants](https://scikit-learn.org/stable/modules/naive_bayes.html)

## Settings

::model-settings

## Strengths and limitations

The model can use non-negative counts directly. Measurements in centimetres and ages in years carry different meanings from event counts. A zero in a new row supplies no evidence from that feature. If an event never occurred for a class during training, the model may treat a new occurrence as impossible for that class without [smoothing](/help/models/naive-bayes/multinomial-nb/alpha).

## When to choose it

Choose this variant when you can count occurrences, such as contacts in different campaigns. Use [Gaussian Naive Bayes](/help/models/naive-bayes/gaussian-nb) as a comparison if your inputs are measurements rather than counts.
