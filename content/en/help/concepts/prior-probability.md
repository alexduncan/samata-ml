---
docType: concept
title: Prior probability
description: Learn how a classifier combines a starting chance for each class with evidence from a row.
summary: A class prior is a starting probability for an answer before the model considers a row’s measurements.
order: 32
terms: [class prior, prior probability]
surfaces:
  - src/features/models/model-option-copy.ts
---

A prior probability is the chance a classifier starts with for a class. A model such as naive Bayes combines that starting chance with evidence from each row’s measurements.

## The idea

A model can use the share of each class in training to set the starting chances. An alternative is to start with equal chances. If two classes fit a row’s measurements about equally well, the class with the larger prior can have the higher final score. The priors describe a starting point for the model. The intended population may have a different mix of classes than the sample. [Class priors in naive Bayes](https://scikit-learn.org/stable/modules/naive_bayes.html)

## An example

In Palmer Archipelago Penguins, use the column details for `species` to compare how often each species occurs. Some species contribute more rows in this sample. Fit Gaussian naive Bayes with bill length and bill depth as features, then look at held-out class errors. If you measured a penguin whose bill fits two species about equally well, higher starting odds for one species could change the predicted class. [Palmer Penguins dataset description](https://allisonhorst.github.io/palmerpenguins/)

## Where it matters

For models that offer :ui[Learn class priors], see [how the setting works](/help/configure-model) before changing it. Check the [errors for each class](/help/metrics/understanding-results) to see what the model does when the measurements are ambiguous. A frequent answer can still be wrong for an individual row.
