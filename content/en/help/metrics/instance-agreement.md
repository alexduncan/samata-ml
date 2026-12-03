---
docType: metric
title: Instance agreement
description: Understand how selected models agree on aligned held-out rows.
order: 4
---

# Instance agreement

Instance agreement groups held-out rows by how many selected models predict each row correctly. It helps you see whether models succeed on the same examples.

## What it measures

For each matched row, count the selected models whose prediction matches the recorded class. The summary share counts rows that every selected model got right, divided by all matched rows.

## How to read it

For example, imagine two Iris models evaluated on the same ten held-out rows. If both get the same eight rows right, the all-correct share is 80%. The other rows can still be correct for one model.

## Watch out for

The models need compatible, aligned held-out rows for this comparison. Agreement on correctness does not mean models made the same wrong prediction. A small matched set may not represent future data.
