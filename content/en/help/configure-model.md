---
title: What do these settings mean?
docType: workflow
description: Learn what the available settings control when a model trains.
order: 2
surfaces:
  - src/features/models/app-model-configuration.ts
  - src/features/models/model-option-copy.ts
---

# What do these settings mean?

A **hyperparameter** is a setting you choose before training. These settings affect how the model learns, how long training takes and how well the model predicts on new rows.

## Start with the settings on screen

In :ui[Manual] mode you can keep the starting settings or change them yourself. The form shows the choices, limits and notes for the model you selected. If a choice is unavailable, read its note before changing another setting. For example, Samata limits which penalties you can combine with the limited-memory Broyden–Fletcher–Goldfarb–Shanno (L-BFGS) solver.

Change one setting at a time so you can see what changed the result. On the Iris Flower Species sample, set `class` as your target and train a logistic regression model with the starting settings. Train a second model with a different compatible :ui[Penalty], keeping the input columns and [training strategy](/help/training-setup) the same. Compare predictions on rows held back from training. A better fit on the training rows alone tells you little about how the model predicts new rows. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## Solvers and learning rate

The :ui[Solver] is the method that adjusts the values the model learns. Some solvers take steps based on how steeply the error changes. Others adjust one value at a time. Solver choice can affect how quickly you get a useful fit.

:ui[Learning rate], when available, controls the size of each step. Large steps can move towards a better fit faster, or overshoot it. Smaller steps can be steadier and take longer.

## Regularisation

A :ui[Penalty] adds a cost during training for certain learned weights. This is a form of **regularisation**. It can help the model pick up patterns that carry over to new rows instead of fitting quirks in the training data.

Different penalties can shrink weights in different ways. Stronger regularisation can help when a model fits the training data too closely, but it can also hide useful patterns. Try comparing held-out scores before you decide how much regularisation to use.

## Stopping

An **iteration** is one step of the solver. :ui[Maximum iterations] limits how many steps the solver can take. :ui[Tolerance] helps decide when further steps are making too little difference to continue. The form shows Samata’s limits, and the exact stopping check depends on the solver.

## Decision trees

A decision tree asks a series of yes-or-no questions about your data. **Impurity** measures how mixed the possible answers are in a group of rows. The :ui[Criterion] scores a proposed split by how much it separates those answers.

:ui[Maximum depth] limits how many questions in a row the tree can ask. A very deep tree can memorise the training data. :ui[Minimum samples per leaf] helps you avoid tiny final groups whose training examples may give a poor guide to other rows.

## Nearest neighbours

**Neighbours** are training rows close to a new row. With a higher :ui[Number of neighbours], more rows vote on each prediction. That can make predictions less sensitive to a single row, but it can also make small groups harder to distinguish.

:ui[Distance metric] determines how you measure closeness. Euclidean measures straight-line distance. Manhattan adds the absolute differences across input columns, using the size of each difference. Minkowski distance includes both as special cases. Use the form note to see when Samata lets you edit :ui[Minkowski power (p)].

:::details[Mathematical detail]

For Minkowski distance, `p = 1` gives Manhattan distance and `p = 2` gives Euclidean distance. In words, a power of one adds the absolute differences, and a power of two takes the square root of the sum of their squares.

:::

## Naive Bayes

**Smoothing** reduces the effect of rare or unseen values. Count smoothing can keep an unseen combination from getting a zero estimate. :ui[Variance smoothing] keeps estimated spreads from becoming too small.

**Priors** are the starting chances assigned to the possible answers, before the model looks at a row’s inputs. :ui[Learn class priors] lets the model use how common each answer is in your data.

:ui[Binarise] converts input values to on or off using a cutoff. If your data already records answers such as yes and no, check how the Bernoulli model will read those values before choosing a cutoff.

## Support vector machines

The :ui[Kernel] is how the classifier compares rows. A linear kernel separates a pair of classes with a straight boundary. A radial basis function (RBF) kernel can draw a curved boundary by giving nearby training rows more influence. Use the form notes to see which settings Samata makes available for the selected kernel.

:ui[Probability estimates] give you an estimated chance for each possible answer. Enabling them for a support vector classifier takes longer to train.

## Neural networks

:ui[Hidden layers] are groups of units between the input and prediction that learn intermediate patterns. More layers or units give the model room to learn more complex patterns, but can make training slower and make the model more likely to memorise the training rows.

The [activation function guide](/help/models/neural-networks/activation) explains how a unit’s rule for changing a score affects what the network can learn.

:ui[Random seed] sets the starting point for the model’s sequence of random choices. Use the same seed when you want to compare runs under the same starting conditions.

## Class weights

:ui[Class weights] decide how much examples of each possible answer count during training. Giving a rare class more weight can make its errors matter more to the model. Compare errors for each class to see how this affects predictions.

## Predicting more than two classes

**Multiclass** means there are more than two possible answers. Some classifiers handle all classes together. Others fit several models, each separating one class from the others or separating a pair of classes. Read the model’s note to see which approach it uses.

## Other settings

An **intercept** is a constant added to the model’s score. With :ui[Fit an intercept], the model can learn a different starting score before it counts the effects of the inputs.
