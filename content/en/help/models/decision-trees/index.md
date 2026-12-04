---
docType: model-family
title: Decision trees
description: See how a tree learns short paths of questions to make predictions from your data.
---

A decision tree learns a series of questions about your inputs. A prediction follows a path through these questions, which can make a small tree's rule easier to understand.

## How these models learn

The tree starts with all its fitting rows. It looks for a question that splits them into simpler groups. For classification, simpler groups have a clearer mix of labels, such as a group mostly made up of one flower species. The same process can repeat within each group. [Decision tree algorithm and trade-offs](https://scikit-learn.org/stable/modules/tree.html)

## Models in this family

::children[model]

## Settings these models share

::children[hyperparameter]

## Strengths and limitations

A short path can explain how a tree made one prediction. Trees can also learn rules for small groups, such as a split that separates just one surprising training row. Those more detailed rules may help little with unseen rows. [Decision tree algorithm and trade-offs](https://scikit-learn.org/stable/modules/tree.html)

## When to use them

Try a tree on Iris Flower Species using petal length and width. Compare a shallow tree with a deeper tree using the same [training strategy](/help/training-setup). Compare the performance on held-out flowers before deciding the extra questions are useful. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)
