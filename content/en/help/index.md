---
title: Help & Guide
docType: hub
description: Find guidance for each step of the modelling workflow.
order: 0
surfaces:
  - src/app.ts
  - src/features/shell/app-sidebar.ts
  - src/features/results/app-results-view.ts
  - src/features/data/app-column-details.ts
---

# Help & Guide

Use this guide to find help for the step you’re working on and look up unfamiliar terms. Start with the workflow below, or browse the articles by topic.

1. In :ui[Load Data], select a sample dataset or upload a comma-separated values (CSV) file.
2. In :ui[Set Target], choose the column you want your model to predict.
3. In :ui[Train Models], choose the columns your model will learn from, select a model, and decide how to check its predictions. See [choosing features](/help/select-features), [choosing model settings](/help/configure-model) and [training strategies](/help/training-setup).
4. In :ui[Compare Results], compare saved models’ scores and see which kinds of mistakes they made. :ui[Macro-F1] averages a score across the possible answers, giving each answer equal weight. For each answer, that score is low when the model misses many cases or predicts it for many rows with another answer.

## Data and model choices

### File and column types

- **Comma-separated values (CSV).** A plain-text file that stores a table, usually with commas between values.
- :ui[Categorical] columns group rows by a value such as a species name. When a model predicts a category, each possible answer is called a class.
- :ui[Numeric] columns hold numbers, :ui[Boolean] columns hold true or false, and :ui[Text] columns hold written values.
- :ui[Date] columns hold calendar dates. :ui[Time] columns hold times of day. :ui[Date/time] columns hold a moment, shown in Coordinated Universal Time (UTC).
- **Coordinated Universal Time (UTC).** A common time reference used to show dates and times consistently across time zones.

### Inspecting data

- :ui[Empty] counts blank values and recognised placeholders for missing data. :ui[Invalid] counts values that are present but don’t fit the detected column type.
- :ui[Distinct values] counts the different values that appear. A constant column has the same value wherever a value is present.
- An **identifier** names an individual row or item. A column with a different value for every row may be an identifier.
- :ui[Min] and :ui[Max] are the smallest and largest values. The :ui[Median] is the middle value in order, or the average of the middle two when there are an even number. The :ui[Mean] is the sum divided by the number of values.
- In :ui[Histogram bins], the :ui[Count] tells you how many values fall in each :ui[Range].
- :ui[Freq.] (frequency) counts how many times a category appears. The :ui[%] column shows that count as a share of the non-missing values.

### Choosing what to predict

- **Target and Feature.** The target is the column you want to predict. A feature is a column the model uses to make that prediction.
- **Target leakage.** An input gives away the answer or uses information that would be unavailable when making a real prediction.
- **Classification and Regression.** Classification predicts a category. Regression predicts a number. This workflow currently trains classifiers.
- **Model and Algorithm.** A model uses patterns learned from data to make predictions. An algorithm is the method used to learn those patterns.

## Install and work offline

Open samatā.ml while you’re online. If your browser offers an install option for the site, use it to open the app from your home screen or app launcher. You can also use samatā.ml in a browser tab.

Leave the app open for its first offline download to finish. Then reopen or reload it. You can do this without a connection once the download has finished.

Offline, you can load a bundled sample such as Iris or upload a CSV file. You can also train models, read Help and compare saved results. Samples such as Palmer Penguins need a connection for a fresh download. A dataset you have already loaded stays in your browser storage with your saved work.

Use the same browser profile to find your saved work. Clearing the site’s data removes your saved work and offline files.

When a new version is ready, finish your current work and close any other samatā.ml tabs or windows. Choose :ui[Reload] in the remaining window. If your browser asks you to close all app windows, reopen the app after closing them.

## Browse Help

::children
