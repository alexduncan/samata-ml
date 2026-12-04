---
docType: workflow
title: Choose a target

description: Choose the column that contains the answers you want your model to predict.
order: 1
surfaces:
  - src/features/shell/app-sidebar.ts
  - src/features/target/app-target-view.ts
---

The **target** is the column that contains the answers you want the model to predict. Choose the target before you select input columns, because it defines what the model learns and how you can tell if its predictions are useful.

## Choose a column with meaningful answers

Open :ui[Set Target] and read the notes beside your candidates. For classification, choose categories that mean something for your question, such as species names. A column with a different value for each row can be useful for identifying records, while offering few repeated examples for learning to predict a class.

Use :ui[Set as Target] on the row for the column you want. If the button is unavailable, read the note for that column. A column with only one observed answer or no usable values gives the model too little information to learn the distinction you want.

## Try it with Iris Flower Species

Load the Iris Flower Species sample and look for the `class` column. Use :ui[Set as Target] to make species the answer. If the row already shows :ui[Current Target], you can proceed to choose measurements such as petal width as inputs. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

When you [choose features](/help/select-features), leave out any column that gives away the answer or that you would only know after making a prediction. If you confirm a different target after creating models, the app discards those models and their results. Check that the proposed target matches your question before confirming.
