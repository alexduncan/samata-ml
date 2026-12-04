---
docType: model
title: Support Vector Classifier
description: Classify rows using a fitted boundary with a margin between groups.
---

A Support Vector Classifier learns a boundary that separates categories and tries to leave space on either side. You can compare simpler boundaries with curved ones by changing the kernel.

## What it does

Try Iris Flower Species with `class` as your target and the two petal measurements as inputs. With two measurements you can picture each flower as a point and the boundaries as lines or curves between groups. A model can still make errors where species overlap. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## How it makes predictions

The classifier compares the new input with the training examples that determine the boundary, its support vectors. The kernel is the rule for those comparisons. The learned boundary then helps determine which category to predict. [Support vector machines and probability estimation](https://www.csie.ntu.edu.tw/~cjlin/papers/libsvm.pdf)

## Settings

::model-settings

## Strengths and limitations

A kernel can handle boundaries that bend. Greater flexibility can also fit quirks in the training rows, and training can take longer. If you request estimates of the chances of each class, check how those chances behave on held-out examples before relying on them. [Practical guide to support vector classification](https://www.csie.ntu.edu.tw/~cjlin/papers/guide/guide.pdf)

## When to choose it

Try this classifier when there is a good reason to expect the measurements to separate classes. Use a simple kernel as a comparison point, then change one setting at a time with the same [training strategy](/help/training-setup).
