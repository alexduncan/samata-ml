---
docType: workflow
title: Inspect your data
description: Check what your columns contain before you choose a target or train a model.
order: 0
surfaces:
  - src/features/data/app-data-view.ts
  - src/features/data/app-column-details.ts
---

Use the dataset preview to check what each row represents and which columns contain information you can use. Inspect the columns before training so you can spot missing data, unusual values and columns that only identify records.

## Check the contents of a column

Select a column heading to open its details. Compare the detected type with what you expect. :ui[Empty] counts missing values, while :ui[Invalid] counts present values that do not fit the detected type. A measurement of zero is a value and can count as a valid number.

For numbers, check the :ui[Min] and :ui[Max] to see the smallest and largest values. Use :ui[Histogram bins] to see where values are concentrated. For a category column, compare the counts for different answers. A category with few rows can be harder to learn and to evaluate.

## Look for useful measurements

Load the Iris Flower Species sample. Compare the details for `petal length` and `class`. Petal length is a measurement that can help predict a flower's species. The `class` column contains the answers the model will learn to predict. Open :ui[Datasheet] to check what the measurements mean and where the data came from. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

A value that uniquely identifies a row, such as a record number, can help you find that record. For a prediction on a new row, look for measurements or groups that carry useful information across many rows. [Choosing features](/help/select-features)

If the table and column details differ from what you meant to load, check your source file before you continue. If you choose :ui[Change Dataset], read the warning before you confirm. Replacing the dataset clears its current target and models.
