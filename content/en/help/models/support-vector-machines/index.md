---
docType: model-family
title: Support vector machines
description: See how support vector models separate categories with space around the boundary.
---

Support vector machines learn a boundary between groups. They try to leave a gap around it, which can help the model separate a new row from other classes.

## How these models learn

The fitting method trades off a wider gap, called a margin, against errors on the training rows. Some rows constrain where the margin can go. The model uses those rows, the support vectors, to define the boundary. A kernel changes how the model compares the measurements and can give it a way to draw a curved boundary. [Practical guide to support vector classification](https://www.csie.ntu.edu.tw/~cjlin/papers/guide/guide.pdf)

## Models in this family

::children[model]

## Settings these models share

::children[hyperparameter]

## Strengths and limitations

You can compare straight and curved boundaries within the same family. A more flexible boundary can also adapt to quirks in the training examples. The scale of the measurements can affect how the kernel compares rows. [Practical guide to support vector classification](https://www.csie.ntu.edu.tw/~cjlin/papers/guide/guide.pdf)

## When to use them

Try Iris Flower Species with petal length and width. Compare a linear boundary with one that can curve, keeping the [training strategy](/help/training-setup) the same. Look at mistakes on held-out flowers to see whether the extra flexibility helps. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)
