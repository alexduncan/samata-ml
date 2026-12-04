---
docType: hyperparameter
title: "L1 ratio"
description: "Adjust the balance of the two parts of the elastic net penalty."
option: l1Ratio
models:
  - logistic-regression
surfaces:
  - src/features/models/model-option-copy.ts
---

The L1 ratio lets you shift the mix of the two penalties in elastic net. One part can set weights to zero, while the other can shrink weights without removing them.

## What it does

Use :ui[L1 ratio] when the elastic net penalty is available and selected. The row below shows how each end of the range maps to the two parts. This control changes the mix. Regularisation strength controls the overall size of the penalty. [Regularisation paths for generalised linear models](https://www.jstatsoft.org/article/view/v033i01)

## Settings at a glance

::option-facts

## How it changes the model

Try the two settings on the same features in Iris Flower Species. A higher ratio puts more weight on the part that can remove effects. A lower ratio puts more weight on the part that can retain smaller effects from both petal measurements. You can compare the held-out scores even if you have no direct view of the fitted weights.

## When to change it

Change the ratio when adjusting the overall penalty alone leaves you with a weak held-out result. Use similarly configured runs so you can see the effect of this one setting.
