---
title: Training Setup
docType: workflow
description: Compare One-Shot Training and Cross-Validation before training your model.
order: 3
surfaces:
  - src/features/models/app-training-setup.ts
---

In :ui[Training Setup], choose how to check your model on rows it hasn’t trained on. Your choice affects how long training takes and how much the scores depend on a single group of rows.

Both strategies use rows with a usable value in your target column. Those rows are the labelled examples that teach the model and let you check its answers.

## Train once with a test group

Choose :ui[One-Shot] to train on one part of your labelled data and test on the other part. The form shows the requested proportions. The app uses a fixed random seed for the split, so running the same setup again uses the same groups of rows.

The split is **stratified**, which means it tries to keep the share of each possible answer similar in both groups. The test rows are **held out**. The model learns from the training rows, and its predictions on the held-out rows tell you how it does on other data.

## Check several groups in turn

Choose :ui[Cross-Validation] to divide your eligible labelled rows into groups called **folds**. Each fold takes one turn as the **validation fold**, the group used to check the model in that round. The model trains on the other folds. Every eligible labelled row takes a turn in a validation fold.

The matrix shows which folds the model learns from and which one checks its predictions in each round. Its percentages illustrate the proportions for equal-sized folds. The group sizes depend on your data.

After the checks, the app trains the final model again on all eligible labelled rows. This is called **refitting**. To score how well your model predicts new rows, the results use the held-out predictions made before that final fit.

## Choosing a training strategy

| :ui[One-Shot]                                                                                                    | :ui[Cross-Validation]                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Trains once, so it is quicker and simpler to follow. The score depends on which rows land in the one test group. | Checks eligible labelled rows in several held-out groups, so the score depends less on one split. Training takes longer. |

## Choose a fold count

Use :ui[Cross-validation Folds] to choose how many groups to make. Samata limits the count using the smallest class, because each fold needs enough rows to check the model. A very small class can still cause training to reject a setup. More folds mean more rounds of training and checking, which can take longer.

## Try it with Iris Flower Species

Load the Iris Flower Species sample, set `class` as the target and train a model with :ui[One-Shot]. Set up a second model with the same input columns and model settings. Choose :ui[Cross-Validation], check the fold matrix, then train the model. Each strategy checks different groups of rows, so use the same strategy for both runs when you want to compare two model settings. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)
