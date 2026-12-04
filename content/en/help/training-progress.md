---
docType: workflow
title: Follow training progress

description: Read the training status and decide what to do when a run finishes or stops.
order: 4
surfaces:
  - src/features/models/app-model-builder-view.ts
---

The training panel shows what the app is doing after you start a run. You can continue to navigate the app while it trains. Use the status and the progress log to see whether it is still fitting the model, checking predictions, or saving the result.

## Read the status and log

The progress bar shows a percentage once the worker can report one. Open the current status to see a log of steps that have started or finished and any warnings. The percentage shows how far the current run has progressed. Use the saved results to judge how well the model predicts.

If you choose :ui[Cross-Validation], the log reports each fold, or held-out group, as the model checks it. It can then report a final training run on the eligible data, called **refitting**. The checks on the groups are the basis of the held-out scores. [Training strategies and held-out rows](/help/training-setup)

## Respond to a finished or stopped run

Choose :ui[View Results] when the app has finished saving the result. If it asks you to :ui[Retry saving], use that action to finish saving the current work. While training is active, the tab that started it can use :ui[Cancel Training] before saving begins.

If training stops, read the reason before you start another attempt. Choose :ui[Train Model] to try the saved setup again, or :ui[Edit Training Setup] when the reason calls for a different strategy or fold count.

## Try it with Iris Flower Species

Load the Iris Flower Species sample, set `class` as your target, and choose a classifier. Choose :ui[Cross-Validation] in :ui[Training Setup] and select :ui[Train Model]. Open the log to see how each fold is checked, then choose :ui[View Results] after training and saving finish. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)
