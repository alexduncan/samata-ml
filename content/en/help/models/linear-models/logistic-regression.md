---
docType: model
title: Logistic Regression
description: Predict a category from a weighted combination of the inputs you choose.
---

Logistic Regression is a classifier that learns a weighted score from your input columns. You can use it as a simple baseline when you want to understand which measurements help separate categories.

## What it does

Try the Iris Flower Species sample with `class` as your target and the four sepal and petal measurements as inputs. Despite the word regression, the outcome you predict here is the species, a category. The lengths and widths are measurements you supply to the model. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## How it makes predictions

The model learns weights that turn each row into scores. In the two-class case, a [sigmoid](/help/concepts/sigmoid) squashes the score between zero and one so you can use it as an estimated probability. Scores from a fitted model can still be too confident. [Statistical learning, chapter 4](https://www.statlearning.com/)

## Settings

::model-settings

## Strengths and limitations

You can use a simple score as a starting point for comparing approaches. The model can miss patterns that need curved boundaries or combinations of measurements. A model that fits the sample well can still make errors on new flowers, especially if they come from species or growing conditions that the sample fails to represent. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## When to choose it

Start here when the measurements might separate the categories with a simple rule. Try a decision tree or [neural network](/help/models/neural-networks) as a second approach if the held-out results leave too many mistakes. Keep the [training strategy](/help/training-setup) and input columns the same so you can focus on the difference between the models.

## Further reading

- [Logistic Regression in 3 Minutes](https://www.youtube.com/watch?v=EKm0spFxFG4)
- [What is logistic regression? (IBM)](https://www.ibm.com/think/topics/logistic-regression)
