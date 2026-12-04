---
docType: hyperparameter
title: "Minkowski power (p)"
description: "Change how the Minkowski metric combines differences across your inputs."
option: p
models:
  - k-neighbors-classifier
surfaces:
  - src/features/models/model-option-copy.ts
---

The Minkowski power determines how much a large difference on one input counts relative to smaller differences on several inputs. It changes how the metric ranks neighbouring rows.

## What it does

Use :ui[Minkowski power (p)] with the Minkowski metric. Samata applies this setting only for that metric. The explanation under [Configure Model](/help/configure-model) describes the relationship to the Manhattan and Euclidean metrics.

## Settings at a glance

::option-facts

## How it changes the model

In Iris Flower Species, two training flowers might have the same total difference in petal measurements from a test flower. One differs mostly in length and the other differs in both measurements. A larger power can make the single large difference count more, changing which flower is closer.

## When to change it

Use the preset for a first run. If you want to test how differences across inputs combine, keep the same inputs and count of neighbours and try a different power.
