---
title: Help & Guide
docType: hub
description: Find guidance for each step of the modelling workflow.
order: 0
surfaces:
  - src/features/shell/app-sidebar.ts
  - src/features/results/app-results-view.ts
---

# Help & Guide

Use this guide to find help for the step you’re working on and look up unfamiliar terms. Start with the workflow below, or browse the articles by topic.

1. In :ui[Load Data], select a sample dataset or upload a comma-separated values (CSV) file.
2. In :ui[Set Target], choose the column you want your model to predict.
3. In :ui[Train Models], choose the columns your model will learn from, select a model, and decide how to check its predictions. See [choosing features](/help/select-features), [choosing model settings](/help/configure-model) and [training strategies](/help/training-setup).
4. In :ui[Compare Results], compare saved models’ scores and see which kinds of mistakes they made. :ui[Macro-F1] averages a score across the possible answers, giving each answer equal weight. For each answer, that score is low when the model misses many cases or predicts the answer too often.

## Data and model choices

### File and column types

- **Comma-separated values (CSV).** A plain-text file that stores a table, usually with commas between values.
- **Categorical, category and class.** A categorical column groups rows by a value such as a species name. When a model predicts a category, each possible answer is called a class.
- **Numeric, Boolean, Date and time, and Text.** A numeric column holds numbers. A Boolean column holds two values, true and false. A date column holds calendar dates. A time column holds times of day. A date and time column holds a moment, shown in Coordinated Universal Time (UTC). A text column holds written values.
- **Coordinated Universal Time (UTC).** A common time reference used to show dates and times consistently across time zones.

### Inspecting data

- **Empty (missing) and Invalid.** A missing value was left empty or uses a recognised placeholder for missing data. An invalid value is present but does not fit the column’s detected type.
- **Distinct values and Constant.** Distinct values are the different values that appear. A constant column has the same value wherever a value is present.
- **Identifier and Identifier candidate.** An identifier names an individual row or item. A column with a different value for every row may be an identifier.
- **Min, Max, Median and Mean.** Minimum and maximum are the smallest and largest values. The median is the middle value in order, or the average of the middle two values when there are an even number. The mean is the sum divided by the number of values.
- **Histogram, range and count.** A histogram groups numbers into ranges. The count tells you how many values fall in a range.
- **Freq. and %.** Frequency is how many times a category appears. In the inspector, its percentage is the count divided by the number of non-missing values.

### Choosing what to predict

- **Target and Feature.** The target is the column you want to predict. A feature is a column the model uses to make that prediction.
- **Target leakage.** An input gives away the answer or uses information that would be unavailable when making a real prediction.
- **Classification and Regression.** Classification predicts a category. Regression predicts a number. This workflow currently trains classifiers.
- **Model and Algorithm.** A model uses patterns learned from data to make predictions. An algorithm is the method used to learn those patterns.

## Browse Help

::children
