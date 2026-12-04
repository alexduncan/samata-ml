---
docType: concept
title: Probability calibration
description: Check whether predictions made with similar confidence are right about as often as that confidence suggests.
summary: Calibration measures the agreement between predicted chances and how often the events actually happen.
order: 43
terms: [probability calibration, calibration]
surfaces:
  - src/features/results/app-model-results.ts
---

Probability calibration checks whether predicted chances match what happens in groups of predictions. It helps you decide how much trust to put in the confidence scores from a model.

## The idea

Imagine collecting many predictions that each report about an 80% chance of being right. If about eight in ten turn out right, the confidence is well calibrated for that group. If six in ten are right, the model was too confident in that group. High accuracy tells you how often the model chose the correct answer. Calibration asks whether its stated confidence matched the frequency of correct outcomes. [Reading a calibration diagram](https://scikit-learn.org/stable/modules/calibration.html#calibration-curves)

## An example

Load Iris Flower Species and train logistic regression to predict `class` using the flower measurements. Open :ui[Calibration] in the results and view its details. Since Iris has three classes, the plot compares confidence in the top prediction with how often that prediction was right. Check the number of rows for a point before deciding whether it shows a pattern. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## Where it matters

Use the [expected calibration error guide](/help/metrics/expected-calibration-error) to read the summary and the plot. A group with few observations can move a lot when one answer changes. The model may lack enough saved probability data to show a reliable check.
