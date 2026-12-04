# Steps

**Status:** partial — Steps 1–2, the provisional classification wizard, numbered single-model results and comparison are implemented. Tuning and model-specific results remain target.

This web application has four sections.

Startup reconciles saved browser state with IndexedDB before opening a workflow view. If a committed change cannot be published, **Restore saved work** withholds workflow actions and offers **Retry saving**, or **Reload** when the saved scroll format requires a compatible app version. The [welcome modal](mockups/00_first-load.html) opens for a fresh workspace once saved-state recovery is clear.

The Project card offers **Delete Project** with a native confirmation. Cancel is the initial action, and either Cancel or idle Escape returns focus to the Project control without deleting data. Deletion clears the project, training results and scroll positions while preserving onboarding choices. Once the exact save is acknowledged, an initiating tab on another route opens Load Data and focuses its heading. If already on Load Data, it keeps the URL, shows selection and returns focus to the Delete Project trigger. A receiving tab keeps its URL and surviving focus. The [navigation specification](app-state-and-navigation.md#66-deleting-the-project) describes the recovery actions.

### Next-step guidance

Learners navigate between steps by choosing a link. The Dot marks one suggested sidebar link at a time. The link retains its usual name and adds the description **Suggested next step** while the cue is present.

| When                                                                                                  | Suggested link                                                                                        |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| The learner is outside Load Data without a dataset                                                    | **Load Data** (`/data`)                                                                               |
| A dataset is acknowledged and the learner is outside Set Target                                       | **Set Target** (`/target`) while no target is selected                                                |
| The learner leaves Set Target without selecting a target                                              | **Set Target** (`/target`)                                                                            |
| Target selection is acknowledged, including an acknowledged replacement that leaves no trained models | **Train New Model** (`/models/new`)                                                                   |
| The learner leaves the first unfinished wizard                                                        | **Train New Model** (`/models/new`) while this dataset and target have never had a trained model      |
| The first training result is acknowledged                                                             | **Train Another Model** (`/models/new`) once the completed wizard is left or View Results replaces it |
| The second training result is acknowledged                                                            | **Compare Results** (`/results`). Comparison also takes precedence when both results arrive together. |

Entering the destination consumes its suggestion, including through browser history. Help above the same workflow page preserves its suggestion. Failed and cancelled actions leave acknowledged guidance unchanged. Reloading a saved project seeds the current trained count. Recovery of a result lost during the same sidebar session never replays its milestone. Leaving comparison or a later training attempt does not restore an already consumed suggestion.

A newly visible cue produces one expanding fade over 1,500ms. The small dot stays visible until the suggestion is consumed. Reduced motion shows the static dot throughout.

## 1. Load Data

**url:** `/data`

This is the first page the user sees when the app loads. It supports two modes: selection mode (`mode: 'select'`) when no dataset is loaded, and preview mode (`mode: 'preview'`) once a dataset has been ingested into browser storage.

### Sample Datasets

The page shows a card for each sample dataset in the generated catalogue at `/datasets/index.json` ([sample-datasets.md](sample-datasets.md)). Each card shows `name`, `tagline`, `stats.rowCount` and `stats.columnCount`, with buttons for "Datasheet" and "Load Dataset". This is shown in [01-1_select-data.html](mockups/01-1_select-data.html).

Pima Diabetes and the former Seaborn Titanic ID are absent from new selection. Titanic Survival (1912 British Inquiry) is a separate sample. Existing saved projects retain their original guidance.

**Datasheet** opens a modal containing sanitised sample information, as shown in [01-2_dataset-card.html](mockups/01-2_dataset-card.html). Hostile markup is stripped. The ready datasheet for a browser-direct sample shows a source notice above the article with a link labelled by its validated HTTPS hostname. Bundled samples and unavailable sources omit it. Card and preview invokers share the request lifecycle. The view concurrently loads the shared cached descriptor and article, and only the active request for the current sample and view can show either result. A failure offers a translated **Retry** for that same owner. Closing returns focus to the surviving invoker. If the view or dataset is replaced, the old request and dialog are retired, and a focus loss moves to the replacement heading. An unrelated focus target that survives keeps focus.

### Custom Dataset Upload

The `.page-header` contains a button "Upload Dataset". Clicking the button displays a modal as shown in [01-3_upload-dataset.html](mockups/01-3_upload-dataset.html).

The modal provides both a keyboard-reachable native file picker and a drag-and-drop zone. Upload criteria:

- Single `.csv` file (case-insensitive filename check).
- File size up to browser limits, max 200 columns.
- Two passes. The modal checks the whole file first (_Checking file_, determinate bytes, nothing written to browser storage), so every parse, shape, size and quota error is reported in the modal. Once the file passes, the modal closes and the Preview Dataset page loads it with progress through dedicated phases: _Reading CSV_, _Detecting column types_, _Calculating statistics_ (step 1 of 3 to 3 of 3); a sample load shows _Downloading dataset_ first (four steps).
- Plain-English error mappings without raw exceptions.
- Dismissing or cancelling the dialog during the check aborts the running validation request, never starts an ingest and retains any existing dataset, target, and models intact. There is no Cancel once the page is loading; a later failure returns to the selection view with a plain-English alert.

### Preview Dataset

Dataset preview displays after successful loading of a dataset by:

1. Clicking the "Load Dataset" button on a Sample Dataset card: the page switches to the preview header and a labelled progress bar immediately, and the table replaces the bar when the dataset is published.
2. A custom uploaded dataset passing the modal's file check: the modal closes and the same loading presentation continues until the dataset is published.

The dataset preview view displays:

- A page header reading "{name} Preview" with row and column counts, a "Datasheet" button for sample datasets only (the datasheet dialog; none for uploads), and a red "Change Dataset" button. The button opens the plain-text `dialog.confirm-dialog`, with Cancel first. Confirmation cancels local training before the deletion and waits for its acknowledgement. If another tab is training, the confirmation stays open with an explanation. After a committed deletion that could not be published, Retry saving finishes the same change. The selection view loads the catalogue when entered from a reloaded preview and offers Retry if the request fails. New data enters preview after acknowledgement of the staged dataset pointer.
- A virtual table (`ui-virtual-table`) scrolled by the document, with a sticky header, column headers showing a sample's display name and column name (only the name for uploads), column widths from the data, and unsupported columns (text, date, time, datetime) marked in red with a hidden ", not used for training". There are no segment controls or Go to row; above the browser's layout limit the table shows the first rows and a notice that all rows are still used for training.
- An inspector overlay panel (`app-column-details`) on the inline end when clicking a column header. **Inspect your data** opens the guide over the preview. Escape in Help returns to the inspector link, and bare Escape closes the inspector.
  - Column name, data type, and description.
  - Missing and invalid record counts and tokens.
  - If numeric: min, median, mean, max, and precomputed histogram bins.
  - If categorical: distinct value count, frequencies sorted descending, and percentages over non-missing values (with Show all / Show fewer toggle).
  - If boolean: true/false frequencies.
  - If date, time or datetime: earliest and latest values at the column's precision. UTC is stated only for datetime.
  - An advisory **Identifier column** note when the effective role is `identifier`, using the same stored role, authored fallback and legacy hint as target and feature selection.
  - Pressing Escape or the Close button dismisses the overlay and returns focus to the column header.

#### Future Development

- Add the ability to modify the values in a column including:
  - Convert numeric columns to `boolean` or `categorical` using rules.
  - Delete records based on specific column values.
- Ability to delete a column.

## 2. Set Target

**url:** `/target`

The user chooses the target variable to predict from their loaded dataset. The header's **learn more...** link opens **Choose a target** over the current table. Visual layout follows [02-1_set-target.html](mockups/02-1_set-target.html) and [02-2_target-set.html](mockups/02-2_target-set.html).

### Workflow States

- **Blocked view (`!hasDataset`):** When no dataset is loaded, a page header and notification alert (`.notification.notification-alert`) are displayed: _"Load a dataset before choosing a target."_ with a link to `/data`. Table actions are not rendered.
- **Loading view:** When column resources are being fetched, a loading status message displays: _"Loading column information…"_.
- **Failure view:** If column information fails to load, an alert message displays: _"Column information could not be loaded."_ along with a "Retry" button.
- **Ready view:** Displays a scrollable table (`table.table`) with a caption (`{Dataset Name} target candidates`) and four columns:
  - **Column Name:** A native row header (`<th scope="row">`). A distinct non-empty authored display name is strong, followed by the regular raw name. Otherwise a single strong raw name is shown.
  - **Type:** The data type formatted as code (`<code>Numeric</code>`, `<code>Categorical</code>`, `<code>Boolean</code>`, `<code>Text</code>`, `<code>Date</code>`, `<code>Time</code>`, `<code>Datetime</code>`).
  - **Notes:** Explanatory reasons or advisory notices:
    - `INELIGIBLE_TEXT`: "Text columns cannot be targets."
    - `INELIGIBLE_DATETIME`: "Date and time columns cannot be targets." It applies to `date`, `time` and `datetime` columns.
    - `INELIGIBLE_ALL_MISSING`: "No usable values."
    - `INELIGIBLE_CONSTANT`: "Only one value is present."
    - `ADVISORY_IDENTIFIER`: "This column may identify individual records."
    - `ADVISORY_MISSING_VALUES`: "{count} missing or invalid values."
    - `ADVISORY_HIGH_CARDINALITY`: "{count} categories; check that this is a meaningful target."
    - `ADVISORY_TARGET_CANDIDATE`: "Suggested target"
    - `METADATA_UNAVAILABLE`: "Column information is unavailable."
      Disqualifying reasons disable the column. The effective identifier role is advisory and can appear alongside a disqualifying reason. Notes use small text and group the missing and invalid count using the current locale.
  - **Action:** The header, cell and compact buttons are centred.
    - For the currently selected target: A disabled button reading "Current Target".
    - For eligible columns: A button with `.btn-primary` reading "Set as Target" (accessible name: `Set as Target: {column}`).
    - For ineligible columns: A disabled button reading "Set as Target".

The native table paints `thead` in stone-200, visible through transparent column header cells. Row headers retain their own styling. The local overflow wrapper allows the logical-end action to scroll into view when its button receives keyboard focus.

### Model Discard Warning and Confirmation

- If any models exist (`models.length > 0`), an alert notification displays above the table: _"Changing the target will reset all existing models."_
- Clicking "Set as Target" for a different column opens a plain-text native `dialog.confirm-dialog` with Cancel first. The protected target change discards existing models and results after explicit confirmation. The dialog stays usable when another tab is training. A committed change awaiting publication keeps the dialog open with Retry saving and disables duplicate deletion.
- Dismissing the modal (via Cancel or Escape) retains all existing models and restores focus to the invoking button.
- If the dataset is changed while the modal is open, the modal closes safely without applying pending mutations.
- Clicking the button for the column that is already the current target is a no-op that never displays confirmation or alters models.

### Continuation

- After the target change is acknowledged, the user stays on `/target` to inspect the table.
- A "Train Models" link (`<a href="/models" class="btn btn-primary">`) in the page header enables proceeding to Step 3 once a target is selected.

## 3. Train Models

**URLs** — `/models` for the overview, `/models/new` for a provisional wizard, and `/models/{num}` for a saved result or a historical draft.

Learners can train multiple models to predict the target variable. A new model has five wizard steps followed by an explicit handoff to its numbered results page.

If the learner visits `/models` or `/models/new` before selecting a dataset or target, a notification links to the missing prerequisite. A blocked visit creates no draft.

Once a dataset and target are configured:

- If no models exist, `/models` displays the empty notice _"No models yet. Train a new model to get started."_ (`data-testid="models-empty"`).
- The overview's **Train New Model** and the sidebar's **Train New Model** (no trained models) or **Train Another Model** link to `/models/new`. An explicit visit opens or resumes the single provisional model for the current dataset and target. The route shows a labelled loading state until a protected save binds that visit to a model. A failed or pending save offers recovery. Model numbers increase and are not reused when a draft is abandoned.
- If models exist, `/models` renders a table (`data-testid="models-list"`) with columns:
  - **Model Name:** Displays `Model {num} — {Library Name}` (e.g. "Model 1 — Logistic Regression") or `Model {num}` if no model is selected yet. Models cannot be renamed, deleted, or duplicated.
  - **Features:** A comma-separated list of selected features in dataset column order, or "Not selected".
  - **Configuration:** Hyperparameter settings or "Not configured".
  - **Training Setup:** The formatted strategy and split or fold count, or "Not configured".
  - **Duration:** A saved finite non-negative duration is translated as minutes and seconds, for example **1min 0sec**. Round the stored milliseconds once to whole seconds, then split into total minutes and remaining seconds. Both units are shown at zero and minutes continue above 59. Each integer uses the locale's digits without grouping. **Not trained** is the fallback when no valid duration is available.
  - **Action:** **View Results** opens the numbered result. **Continue** opens the current provisional draft at `/models/new` or a historical draft at its numbered URL.
- The header includes a "Compare Results" button (`<a href="/results">`). It is disabled with a visible hint until at least two models have completed training (`$canCompare`).

The sidebar shows **Train Models** until the target is set. It then groups the training action and acknowledged trained models under **All Trained Models**. Each result link has a numbered swatch, the saved label or catalogue name, a feature count at inline-end and a visually hidden trained label. The current wizard has a static **Training New Model…** row through Step 5 completion. A well-formed but missing model number stays on its URL and links back to Models.

Leaving an unfinished wizard through an app link or a reversible same-document Back/Forward action requires **Stay** or **Leave**. Leave removes only the matching unfinished provisional draft after any local attempt settles. If a save finishes first, the trained result stays available. Opening or closing Help over the wizard retains its identity, form edits and scroll. Reload and browser departures outside the app-owned history stack preserve the saved draft. See [Navigation Behaviour](app-state-and-navigation.md#5-navigation-behaviour).

The connected `app-model-builder-view` accepts `modelNum: number = 0` (`model-num`) and exposes `focusHeading(signal): Promise<void>` and `whenSettled(): Promise<void>`. It has no custom slots, events, parts or CSS properties. On `/models/new`, the shell supplies the acknowledged binding's model number. A numbered trained route has one focusable results h1. Only one wizard step has `aria-current="step"`. An acknowledged transition closes the old content with a measured block-size transition, making it inert and moving focus to a stable heading, then opens and focuses the next heading. Reduced motion settles and focuses without animation. See the `MW-ROUTE`, `MW-GUARD`, `MW-STEP`, `MW-PROGRESS` and `MW-HELP` criteria in the [workflow implementation record](plans/archive/model-training-workflow.md).

### 1. Choose Model

The catalogue adapter (`model-catalogue.ts`) exposes supervised algorithms from `web-ml` suitable for predicting the active target:

- Categorical or Boolean target. Eight classifiers are available in library index order.
- A numeric target reaches Section 1 and shows `No classification model available` with a link to `/target`. Text, date, time and datetime have empty catalogue lists. Target selection and saved-state hydration exclude all of them before the builder. Regression, clustering and PCA are excluded.
- A model whose `modelId` is no longer available is reset to Section 1 at startup.

The UI renders candidate models:

- Each classifier appears in a native list item containing an [illustrated model card](components/card.md). Bernoulli, Gaussian and Multinomial Naive Bayes use `bernoulli-naive-bayes.svg`, `gaussian-naive-bayes.svg` and `multinomial-naive-bayes.svg`. The other classifiers use `k-nearest-neighbours-classifier.svg`, `logistic-regression.svg`, `mlp-classifier.svg`, `support-vector-classifier.svg` and `decision-tree-classifier.svg`. All eight use `/assets/` URLs and the per-card geometry from [03-2](mockups/03-2_train-models-1-choose-model.html).
- The card shows `Model Description` and `Select Model`. Their accessible names include the model name. The current model shows `Selected` beside its select button, and that button exposes `aria-current="true"`.
- **Select Model** saves the chosen model, initial eligible features and Step 1 completion together. After acknowledgement, the heading shows the model name and Step 2 opens. Choosing the current ID preserves setup data. An unavailable save keeps the current step and offers **Retry saving** when publication is pending.
- **Model Description** opens the classifier's Help article, or its published family article if the classifier article is pending. A lookup failure leaves the chooser open with a delivery message. Activate the same button to retry.
- Once completed, the section header displays an "Edit" button (`reopen-btn`). Reopening with downstream completions prompts a plain-text `dialog.confirm-dialog` with Cancel first. Confirming clears downstream completions while preserving selections.

### 2. Select Features

Displays a tabular selection of all dataset columns in canonical dataset order:

- **Target column:** Rendered with a "Target" chiclet badge and no checkbox cell. The target variable is never selectable as a feature.
- **Ineligible columns:** Columns of type `text`, `date`, `time`, `datetime`, all-missing, or constant are disabled with visible note badges explaining why they cannot be included.
- **Advisory columns:** Eligible identifier columns and columns marked as leakage for the selected target default unticked with advisory notes. The learner may deliberately select them. An identifier that is ineligible by type or statistics remains disabled and lists the disqualifying reason before the identifier note.
- **Selection rules:** At least one feature must be selected to proceed. Initial features default to all eligible columns once on completing Section 1; intentional empty or subset selections persist across page reload.
- **Continue** saves the eligible feature selection and Step 2 completion together before opening Step 3. The completed heading gives the localised feature count.
- **What are features?** links from the heading to `/help/select-features`, which explains features, target columns and leakage using Iris.
- Once completed, an "Edit" button allows reopening Section 2. If a later section is complete, it uses the same Reopen Section confirmation.

The native table is named by its caption and paints `thead` in stone-200 beneath transparent column header cells. The table’s local horizontal overflow wrapper takes the available width up to `calc(60rem - 2rem - 2px)`, accounting for the reference containing box, horizontal padding and borders. Inline-size containment keeps the table’s minimum width out of the wizard grid sizing. At narrow RTL widths, the enabled feature checkbox provides a keyboard path into the table, and ArrowLeft scrolls the wrapper towards its logical-end Notes column.

### 3. Configure Model

Section 3 activates after Section 2 and renders `<app-model-configuration>` ([spec](components/model-configuration.md)), a manual form generated from the selected classifier's catalogue document:

- **Fields:** every non-hidden option as a select, checkbox, range with exact number, number with Reset, compound mode select (`maxDepth`, `gamma`, `binarize`, `classWeight`) or layer editor (`hiddenLayerSizes`). Ranges show the recommended slider span; the number accepts any value in the valid domain.
- **Mode:** Manual is selected; Random Search (advanced) is disabled until tuning is specified.
- **Dependencies:** fields whose dependency is unmet are hidden with a dependency note; solver/penalty combinations follow the policy rule.
- **Multiclass:** when the target has more than two classes, a read-only note states the strategy used (no choice is offered).
- **Help:** the section heading links to `/help/configure-model` ("What do these settings mean?") for definitions and setting guidance. Each field shows a plain-text hint associated with its control.
- **Completion:** `Save & Continue` saves sparse overrides with Step 3 completion. On acknowledgement it shows `3. Model Configured` with `Edit` and opens Training Setup. A validation failure focuses the first invalid control, and storage recovery retains the eligible edits and current step.
- **Edit:** confirmation is requested when a later section, including Training Setup, is complete.

### 4. Training Setup

Choosing a strategy requires ready metadata for the current dataset and target. For classification, samatā requires at least two observed classes with two or more rows each. Categories with no observed rows are excluded from this check. This is an input rule in samatā. The training library web-ml determines whether it can execute the requested partition. If the target is ineligible or missing, the section explains why and links to Set Target. If metadata cannot be read, the section offers Retry.

**One-Shot** is selected initially. It requests an 80% training and 20% test split with stratification and a fixed seed of 42. **Cross-Validation** starts at five folds or the eligible maximum, whichever is smaller. The range and exact number field accept integers from 2 through the smallest observed class count, capped at 10. A scrollable matrix shows the training and validation roles for each run and the summary gives their approximate percentages. The strategy select describes the current choice beside the control and keeps the requested split note visible for One-Shot. Both Help links open the Training Setup article over the builder.

**Train Model** is the form's submit button. A field error leaves it enabled and submission moves focus to the exact number field. The controls are disabled when the setup is blocked or read-only. Valid submission requests one training attempt. The builder advances to Step 5 only after the matching start is durably acknowledged and shows the chosen strategy in the completed Step 4 heading. A rejected start leaves Step 4 open with a reason. The **Training Setup** column on Models uses the same formatted summary. See [Training Setup](components/training-setup.md) for the controls and validation states.

For targets with more than two categories, the multiclass strategy is fixed by the model (native, One-vs-Rest or One-vs-One as the classifier supports) and shown read-only in Section 3. Selecting a strategy and Error-Correcting Output Codes remain future work.

### 5. Training

The step heading offers **Follow training progress** once the training panel is available. The link previews the guide in the light tooltip and opens Help without leaving the current attempt.

Training runs in a dedicated worker while the app remains navigable. One-Shot evaluates an independent stratified holdout. Fixed Cross-Validation evaluates the chosen folds and refits the classifier on all eligible rows. See [Machine Learning Orchestrator](machine-learning-orchestrator.md) for the worker and storage contract.

The [training panel](components/training-progress.md) displays a labelled native progress bar, the latest status and a chronological log in a native disclosure. The saved disclosure preference survives reload. The bar has no value until the run reports a percentage. Measured progress stays visible during saving, and the owning tab can cancel before saving. Other tabs show their remote training state. Committed work awaiting publication offers **Retry saving** with unavailable actions disabled.

After a matching local cancellation or fitting failure, **Training Stopped** shows the acknowledged reason and the run's last measured percentage in red, when available. **Train Model** starts a new attempt with the saved setup. **Edit Training Setup** returns to the editable form. Help preserves the stopped state. A fresh reload without that in-memory attempt returns to the saved setup with any recovery reason.

Acknowledged completion shows 100%, **Elapsed time {duration}** and a primary **View Results** button at the same `/models/new` visit. The duration uses the saved minutes and seconds format above, separate from the live milestone and the saved log. **View Results** revalidates that visit's pinned first run, acknowledges the result and replaces the visit with `/models/{num}` without adding a Back stop. A trained numbered deep link opens the result directly.

While the fitted models are available, the worker also measures feature importance on each held-out partition and the log gains two notes: **Measuring feature importance on held-out rows…** when the first measurement starts and **Feature importance could not be measured for this run.** once if it cannot be saved. Training still completes in the second case. Detailed timing tables for nested evaluation and tuning belong to the later results and tuning phases. The [03-6 draft](mockups/03-6_train-models-5-train.html) awaits human styling.

### 6. Single Model Results

**View Results** replaces the provisional wizard visit with `/models/{num}`. A direct link to a trained model opens the same page. Its sticky page header contains a large numbered swatch and a focusable **{saved label or catalogue name} Results** heading.

**Training Details** is a native disclosure. Its description list shows the dataset, model, source records, target and data type, source target-class distribution, selected feature names, training strategy, hyperparameters and training and held-out row counts. Selected features use up to three columns. The Datasheet button opens the sample datasheet; uploaded datasets instead have a native Dataset Preview link. Model Description resolves the saved classifier or family Help article. One-Shot uses the saved partition counts. Cross-Validation shows training rows for each fold and the pooled held-out row count. The training folds overlap. Missing historical fields have an unavailable label.

The shared sections appear in this order.

1. **Overview** links to **Understanding results** and shows test-split or pooled held-out balanced accuracy and Macro-F1 as Metric Tiles linking to their Help articles. It warns when the paired mean of training minus held-out balanced accuracy reaches ten percentage points. **Classification Performance** in Details lists accuracy, balanced accuracy, Macro-F1, MCC and any supplied baseline numbers, with groups for ranking and probability-quality observations.
2. **Fold Scores** shows the held-out balanced-accuracy chart and applicable reference marks. Details gives scores and timings for each partition. Cross-Validation includes the fold mean, sample standard deviation and available interquartile range. These describe fold variation. One-Shot gives the test split without Cross-Validation spread rows.
3. **Class Predictions** shows a confusion matrix scoped to held-out rows. The binary matrix labels cells True Positive, False Negative, False Positive and True Negative, with actual classes in rows and predicted classes in columns. Boolean headers prefix the class names with Positive or Negative. Categorical and unverifiable target types use plain class names in the headers. The multiclass matrix shows actual-row share, raw count and support. Above twenty classes it displays the twenty largest actual classes initially and offers a true-class filter while retaining all predicted columns. Details gives the binary outcome flow or multiclass Classee evidence, and the per-class precision, recall, F1 and support for every class.
4. **Probabilities & Threshold** applies to binary classifiers. It shows the two actual-class series in a grouped histogram with a single cutoff marker. Details contains the labelled cutoff control, selected-cutoff outcome counts, sensitivity, false-positive rate and probability bin data. The chosen cutoff survives reload and leaves stored scores unchanged.
5. **Calibration** shows expected calibration error or its availability reason. Details has the square reliability plot, the aligned bin counts and a native data table. Binary calibration describes observed positive rate. Multiclass calibration describes top-label confidence and accuracy. Empty bins remain gaps in the reliability plot.
6. **Feature Importance** shows up to five saved held-out permutation-importance features when the model beats the most-frequent baseline. Details contains all available feature evidence. Missing, older and at-or-below-baseline results have named states.

Each section has an independent **Show details** / **Hide details** action. Details start closed, are removed on collapse and return focus to the button when they contain the focused element. Training Details also starts closed. Only the cutoff and class filter persist as numbered-results preferences. The [results presentation](results-presentation.md) defines exact-value tooltips and native chart tables. Named availability reasons apply independently to ranking, the cutoff explorer and calibration. A saved decision score can support a ranking measure in a run without probability estimates.

The numbered route shows loading, untrained, legacy, lost and recoverable read-error states. Legacy and lost results offer a Models link. Read errors offer Retry. A result that is missing at startup returns the model to Training Setup with its saved configuration and a notice. See [Model Results](components/model-results.md) for component contracts and examples.

## 4. Compare Results

The header links to **Comparing models** with a light preview tooltip. Opening and closing the guide preserves the selected runs and exposed comparison evidence.

**url:** `/results`

Compare saved classifier runs for the current dataset and target. On the first visit, wait for the candidate results to settle and select up to eight usable runs in model-number order. Preserve deliberate deselection and add newly eligible models while there is space. Show why a result is still loading or unavailable, with the applicable recovery action. With fewer than two trained models, show the Models link. With a single usable selection, retain its individual evidence and explain what needs a pair.

On a direct or reloaded visit, the sidebar resolves the sample target's authored display name separately and shows the actual column name while the descriptor loads.

| Section               | Summary                                                                                                            | Details                                                                                                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Overview              | Evaluation method, Balanced accuracy and Macro-F1. Show an evaluation-context notice when selected results differ. | Expand the same table with Accuracy and MCC, then Ranking Performance, Probability Quality, Classification Counts, and Generalisation & Stability.                                             |
| Fold Scores           | Held-out balanced-accuracy dots for each usable Cross-Validation run.                                              | Fold scores and summaries, per-fold observations and saved aggregate timing, including applicable One-Shot fit time.                                                                           |
| Class Errors          | Individual error-rate series by actual class.                                                                      | Error rates, counts and held-out support. Distinguish pooled and test-split scopes for mixed evaluations.                                                                                      |
| Pairwise Comparison   | Model A, Model B and Swap.                                                                                         | Signed A-minus-B confusion counts and a true-class filter for more than 20 classes.                                                                                                            |
| Practical Equivalence | The paired probability chart or its status.                                                                        | Equivalence width, Retry for errors and outcome probabilities with frequencies.                                                                                                                |
| Instance Agreement    | The share of matching held-out rows all selected models classified correctly.                                      | Correctness-count histogram and Count/Share table covering every bucket, including zero models correct.                                                                                        |
| Feature Importance    | Up to five held-out permutation-importance features per protocol cohort.                                           | Ordering, share and display-limit controls, and structured evidence for the projected features. Opening Details extends the plot to up to 15 features per cohort or the saved Show all choice. |

Each section can open independently. The Overview preserves its table, header cells and scroll position when adding or removing detail rows. The other sections mount their evidence directly inside Details. Instance Agreement uses a Metric Tile linked to its Help article. A fresh visit or reload starts collapsed. Saved selections, pair, width, filter and importance controls persist. Use the shared tooltip for exact numeric values. Highlight only a unique best value at displayed precision in a comparable, complete score row. Results definitions and abbreviations live in Help & Guide.

Mixed runs retain their own valid scores. Each analysis states why it is unavailable when its inputs differ. Practical Equivalence uses the active pair’s matching Cross-Validation folds and the existing paired posterior. The width defaults to 1 percentage point and accepts 0.1–10 points in 0.1-point steps. Swapping the pair reverses the signed differences and requests the corresponding ordered posterior. See [Results Comparison](components/results-comparison.md) for all operation gates and [State and storage](state-and-storage.md#5-ui-state-persistence-rule) for preference ownership.
