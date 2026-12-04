---
docType: concept
title: Data leakage
description: Spot information that gives a model the answer before it would know it in real use.
summary: Data leakage gives training or evaluation information that would be unavailable at prediction time, making results look more useful than they are.
order: 41
terms: [data leakage, target leakage]
---

Data leakage gives a model information it would be missing when asked to make a new prediction. It can make an evaluation look much better than the model’s performance in real use.

## The idea

One kind of leakage happens when an input gives away the answer or is measured too late. Another happens when training uses information from rows set aside for evaluation. Holding back a group of rows helps check new predictions, and you still need to make sure that every input would be available when you plan to use the model. [How information can leak into an evaluation](https://scikit-learn.org/stable/common_pitfalls.html#data-leakage)

## An example

Open the Bank Telemarketing Term Deposit sample and inspect the `duration` column. If you want to predict `y` before a call starts, its eventual duration would be unknown. Keep that column unticked when you choose features for `y`. Samata flags it as leakage for this target. The sample records calls from a historical banking campaign. Use it to learn how to check when model inputs become available. [Bank Marketing dataset and duration warning](https://archive.ics.uci.edu/dataset/222/bank%2Bmarketing)

## Where it matters

When you [choose features](/help/select-features), ask when each value was recorded and when you would make the prediction. A strong held-out result can still rely on a column that would be unavailable then. Check the datasheet or ask how the source file was made when a column’s meaning is unclear.
