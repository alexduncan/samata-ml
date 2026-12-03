# Specification Index

Authoritative product and engineering specifications for `samata-ml`. **Planning agents** use this index to pick the specs a change needs and read only those. **Implementation agents** read only the files a plan lists under _Required reading_.

The specs describe the intended design. Each spec's status line, and the [Known gaps](#known-gaps) list, say exactly how much of it is built. Plans in [`plans/`](plans/README.md) describe proposed and in-flight work; when a plan is implemented, its final `Sync specification` task updates the specs it lists under _Specification changes_.

If code and a spec disagree, do not silently pick one. Check [Known gaps](#known-gaps). If the conflict isn't listed there, record it in the plan's _Risks and open questions_ section.

## Status

Each spec has a `**Status:**` line under its title, and the same status in its row below (`bun run plans:check` fails if they differ):

- **implemented** — describes the code as it is.
- **partial** — some rules apply now; the rest is target design. The status line says which.
- **target** — agreed design that the code does not follow yet. A plan must say how to get there.
- **draft** — not yet agreed; has open questions. Do not plan against it without the user answering them.
- **reference** / **stub** — context only / not yet written.

## Writing specs

These rules apply whenever a spec changes, whether in a plan's `Sync specification` task or a no-plan fix.

- **Present tense, no history.** Say how the system works: interfaces, data shapes, state transitions, invariants and edge cases. Don't write "Updated X to do Y", "Added in <plan>", migration steps or task checklists. Keep rationale only where a reader needs it to avoid undoing a decision.
- **Synthesise; don't copy.** Merge lasting rules into the existing sections rather than pasting plan text.
- **One rule, one place.** When behaviour changes, update or delete every copy of the old rule, so no two specs contradict each other.
- **Honest status.** Move the status towards `implemented` only for what the code does now. A `partial` status line names what is still target design.
- **Known gaps.** Narrow an entry's wording once a change resolves part of it; once it is fully resolved, replace its text with _Resolved._ and keep its number.

## Specs

| Spec                                                                 | Status      | Read when                                                                                                                |
| -------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------ |
| [VISION.md](VISION.md)                                               | reference   | Planning a new feature (product intent, educational and ethical goals)                                                   |
| [workflow-steps.md](workflow-steps.md)                               | partial     | Four workflow steps, provisional model wizard, numbered results and comparison. **Wins on user-facing behaviour.**       |
| [ARCHITECTURE.md](ARCHITECTURE.md)                                   | partial     | New directories or modules, routing, build, delivery, caching, Bun tooling                                               |
| [results-presentation.md](results-presentation.md)                   | implemented | Section disclosures, tables, charts and metrics on numbered results and Compare Results                                  |
| [charts.md](charts.md)                                               | implemented | Chart design, colour, accessible interaction and Observable Plot rules                                                   |
| [COMPONENTS.md](COMPONENTS.md)                                       | partial     | Any Lit component, style primitive, store binding, a11y or i18n in UI                                                    |
| [visual-design.md](visual-design.md)                                 | partial     | Anything a user sees: colours, type, spacing, tokens, mockup fidelity, contrast. Wins over the mockups on accessibility. |
| [app-state-and-navigation.md](app-state-and-navigation.md)           | draft       | Routes, provisional binding and departure, Help history, scroll memory, model lifecycle and project reset                |
| [state-and-storage.md](state-and-storage.md)                         | draft       | Persisted schemas, IndexedDB, protected deletion and multi-tab recovery                                                  |
| [data-ingestion.md](data-ingestion.md)                               | implemented | CSV upload and parsing, column statistics and roles, guarded dataset hand-off                                            |
| [sample-datasets.md](sample-datasets.md)                             | implemented | Typed sample descriptors, build-time validation, generated catalogue and datasheets                                      |
| [publication-history.md](publication-history.md)                     | implemented | First-push dataset history audit and maintainer publication procedure                                                    |
| [preview-dataset.md](preview-dataset.md)                             | implemented | Dataset preview, in-page loading, datasheet and column inspector                                                         |
| [machine-learning-orchestrator.md](machine-learning-orchestrator.md) | implemented | Browser worker, evaluation and durable classification training                                                           |
| [content-and-i18n.md](content-and-i18n.md)                           | partial     | Markdown content pipeline, localisation and contextual Help definitions                                                  |
| [help-documentation.md](help-documentation.md)                       | partial     | Writing, reviewing or checking Help articles: archetypes, rules, figures, sources of truth, maintenance                  |
| [testing.md](testing.md)                                             | partial     | Writing or running tests                                                                                                 |
| [mockup-review.md](mockup-review.md)                                 | implemented | Reviewing and promoting mockups, requesting markup changes and commissioning an app port                                 |
| [standards-and-documentation.md](standards-and-documentation.md)     | implemented | Any exported TypeScript (TSDoc rules)                                                                                    |

### Component specs (`components/`)

Read [COMPONENTS.md](COMPONENTS.md) first; a component spec overrides it only where it says so.

| Spec                                                            | Status      | Tier                                                                                           |
| --------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------- |
| [button.md](components/button.md)                               | draft       | Style primitive `.btn`                                                                         |
| [chiclet.md](components/chiclet.md)                             | implemented | Style primitive `.chiclet`                                                                     |
| [dialog.md](components/dialog.md)                               | implemented | Shared native-dialog style primitive                                                           |
| [page-header.md](components/page-header.md)                     | implemented | Page-header/focus style primitive and sticky-header helpers                                    |
| [sidebar.md](components/sidebar.md)                             | implemented | Connected `app-sidebar`, workflow summaries and Project confirmation                           |
| [welcome-modal.md](components/welcome-modal.md)                 | implemented | Connected `app-welcome-modal`                                                                  |
| [content-modal.md](components/content-modal.md)                 | implemented | Connected `app-content-modal` and presentational `app-content-dialog`; prose styling pending   |
| [training-progress.md](components/training-progress.md)         | implemented | Native progress, stopped-run recovery, log, live milestones and acknowledged elapsed time      |
| [training-setup.md](components/training-setup.md)               | implemented | Training strategy definitions, paired fold inputs and accessible fold matrix                   |
| [metric-tile.md](components/metric-tile.md)                     | partial     | Shared Metric Tile style and stories, and live Summary values pending the metric Help articles |
| [tooltip.md](components/tooltip.md)                             | implemented | Presentational `ui-tooltip` with Help link and native table examples in Storybook              |
| [model-results.md](components/model-results.md)                 | implemented | Numbered result, Training Details, terms and shared result elements                            |
| [results-comparison.md](components/results-comparison.md)       | implemented | Connected comparison route, terms disclosure and presentational comparison elements            |
| [results-comparison-t1.md](components/results-comparison-t1.md) | implemented | Presentational comparison elements, native interactions and Storybook cases                    |
| [card.md](components/card.md)                                   | implemented | Presentational `app-dataset-card`, `app-model-card`                                            |
| [virtual-table.md](components/virtual-table.md)                 | implemented | Presentational `ui-virtual-table` (styled appearance pending)                                  |
| [sidepanel.md](components/sidepanel.md)                         | implemented | Presentational `app-column-details`                                                            |
| [model-configuration.md](components/model-configuration.md)     | implemented | Presentational `app-model-configuration` (Section 3 hyperparameter form)                       |

### Backlog

The [UI fixes note](notes/ui-fixes.md) lists remaining requests, including the Cancel Training latency, progress bar and View Results follow-ups. See the [human queue](HUMAN.md#6-style-or-fix-mockups) for drafts awaiting styling.

- [HUMAN.md](HUMAN.md) — the human's work queue: approvals, decisions and mockups to style, each linking to its detail. Every agent keeps it current.
- [TODO.md](TODO.md) — open questions and missing specification, with IDs (`TODO-nn`) that plans can cite.
- [FUTURE.md](FUTURE.md) — deferred features. Do not plan these until they are moved into a spec.

### Other directories

- [`mockups/`](mockups/) — flat static HTML/CSS wireframes (`*.html`, `style.css`, human-owned `mockups.css`, and `css/*.css`), normative for appearance when `<meta name="status">` is `ready` or `implemented` (see [visual-design.md](visual-design.md)); not for markup or behaviour. Browse the catalogue with `bun run mockups`; audit mockup accessibility with `bun run audit:mockups`. Ready/implemented files and `mockups.css` are human-owned; agents may create or edit unstyled, non-normative drafts directly in `mockups/` with `<meta name="status" content="draft" />` ([visual-design §1.1](visual-design.md#11-draft-mockups)).
- [`plans/`](plans/README.md) — implementation plans. Only files that follow the planning template go here.
- [`decision-checklist.md`](decision-checklist.md) — questions every plan and review answers, including Help impact.
- [`templates/`](templates/help/) — archetype templates for Help articles (`templates/help/{docType}.md`).
- [`notes/`](notes/README.md) — the human's rough notes, inbox for planners. Not normative; a plan that uses a note deletes it in its `Sync specification` task. [`notes/feature-importance-requirements.md`](notes/feature-importance-requirements.md) is retained until `web-ml-phase-6-model-specific-results.md`, its final consumer, completes its specification sync.

## Known gaps

Known conflicts between specs, and between specs and code, as of 2026-11-16. A plan that touches one of these must decide it explicitly. Numbers are stable because plans cite them: when an entry is resolved, replace its text with _Resolved._ rather than renumbering.

1. _Resolved._
2. _Resolved._
3. _Resolved._
4. _Resolved._
5. _Resolved._
6. **Service worker specified but not installed.** ARCHITECTURE's offline-first service-worker caching remains target; no service worker is present. Worker tests exercise the application's own typed protocol, without Comlink.
7. _Resolved._
8. _Resolved._
9. _Resolved._
10. _Resolved._
11. **`npx` vs Bun.** The vendored `modern-web-guidance` skill runs `npx`; this repo uses Bun only, so run its commands with `bunx`.
12. _Resolved._
13. **Remaining feature accessibility/style coverage.** Shell tokens, mockup layout, semantic translations and document CSS consolidation are verified without token/parity exemptions. Existing data/model contrast findings remain: 23 exact elements with measured ratios of 2.61:1 to 4.10:1 across five feature owners, measured in [a11y-feature-findings.ts](../tests/a11y-feature-findings.ts) and separately queued in HUMAN.md. The model card and chooser have three-browser story coverage. Remaining feature-story migration and wider private-style consolidation are follow-up work. The static literal-colour checker covers TypeScript declarations/fallbacks; direct CSS declaration scanning remains narrower than the normative prohibition, so passing it alone does not establish complete token use. Mockup accessibility defects remain governed by visual-design's registers; strict shell scans never inherit feature allowances.
14. **Remaining state and navigation scope.** Acknowledged training lifecycle, saved-result insertion and deletion, protected cross-tab state and storage recovery are implemented. Broader ordinary multi-tab synchronisation, general future-schema migrations and later results-state contracts remain target. Final shell manual display and assistive-technology checks remain in the delivery evidence.
15. _Resolved._
16. _Resolved._
17. _Resolved._
18. _Resolved._
