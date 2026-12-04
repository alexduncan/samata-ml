# Help documentation standard

**Status:** partial — the rules and checks are implemented. The pending list in `content/help-docs.lock.json` tracks corpus coverage.

Defines what good Help looks like in samatā.ml, how it is written, how it is checked and how it stays accurate as the model catalogue and the interface change. The `help` content pipeline, the audit commands and the lock file implement these rules. Rule IDs are permanent: a rule is never renumbered or reused, and a retired rule keeps its ID with the text _Retired._

## Rule syntax

One list item per rule: `- **HELP-{AREA}-{n}** ({layer}[, {level}]) — {rule}`. The `layer` is `build` (the content build and `bun run content:check`), `test` (`bun test`), `audit` (`bun run audit:docs`) or `review` (an independent human or agent reviewer). `level` (`error` or `warning`) is written only for `audit` rules. `build` and `test` rules are always errors, and `review` rules have no level. Elsewhere in this document a rule is cited by its bare ID in backticks, never as a list item, so each rule line appears exactly once.

## 1. Purpose and audience

Help serves non-technical learners first, with experienced developers kept in mind: an expert should be able to skip what they know, and a learner should never meet an unexplained term (the expertise reversal effect). Help answers three questions: what is this, why does it matter here, and what should I do.

Help is explanation, how-to and reference. It is never a tutorial; the workflow itself teaches by doing.

## 2. What excellent Help means

Six principles, each with its source.

1. **Relevant, findable, understandable and usable.** Content answers what the reader came for, is easy to locate, is written so they grasp it on first reading, and lets them act on it. Source: International Organization for Standardization, _ISO 24495-1:2023 Plain language — Governing principles and guidelines_ (2023).
2. **One job per page.** A page is an explanation, a how-to or a reference, and does not mix them. Source: Daniele Procida, _Diátaxis_ (2017 onwards).
3. **Coherence, signalling, spatial contiguity, segmenting and pre-training.** Cut what does not teach, signal what matters, put labels beside what they name, chunk long material and define terms before they are needed. Source: Richard E. Mayer, _Multimedia Learning_, 2nd edition (2009).
4. **Layered depth.** Beginners get plain explanation first; experts expand optional detail, so scaffolding that helps novices does not slow experts. Source: Slava Kalyuga, Paul Ayres, Paul Chandler and John Sweller, "The expertise reversal effect", _Educational Psychologist_ (2003).
5. **Accessible by default.** WCAG 2.2 level AA. Success Criteria 3.1.4 (abbreviations) and 3.1.5 (reading level) are AAA aspirations, met through technique G97 (expand an abbreviation on first use) and plain language. Source: World Wide Web Consortium, _Web Content Accessibility Guidelines (WCAG) 2.2_ (2023).
6. **Accurate and grounded.** Every fact has one source of truth (§8) and is generated, not retyped.

Readability formulas are signals, not targets: they do not measure comprehension and they penalise necessary terms. Source: Janice (Ginny) Redish, "Readability formulas have even more limitations than Klare discusses", _ACM Journal of Computer Documentation_ (2000).

## 3. Archetypes

Every article declares one `docType`. Front matter is strict: the build fails on unknown keys.

**Common front matter:**

- `docType` (required).
- `title` (required, at most 70 characters).
- `description` (required, one sentence, at most 160 characters).
- `order` (optional integer, default 1000).
- `surfaces` (optional, a non-empty array of existing repository-relative paths under `src/`).

There is no `updated` key; the lock file records review.

| `docType`        | Job and Diátaxis mode                                     | Extra front matter                                                                                                                                | Required H2 sections, in order                                                                           |
| ---------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `hub`            | Entry point to all Help (reference)                       | None                                                                                                                                              | None                                                                                                     |
| `section`        | Lists the articles under one heading (reference)          | None                                                                                                                                              | None                                                                                                     |
| `workflow`       | Guides one workflow step (how-to)                         | `surfaces` required                                                                                                                               | None                                                                                                     |
| `model-family`   | Explains how a family of models learns (explanation)      | None                                                                                                                                              | `How these models learn`, `Models in this family`, `Strengths and limitations`, `When to use them`       |
| `model`          | Explains one model (explanation)                          | None                                                                                                                                              | `What it does`, `How it makes predictions`, `Settings`, `Strengths and limitations`, `When to choose it` |
| `hyperparameter` | Explains one setting and its effect (explanation, how-to) | `option` (exact catalogue option name) and `models` (non-empty array of `ClassifierId`s in the path's family; exactly one for a model-level path) | `What it does`, `Settings at a glance`, `How it changes the model`, `When to change it`                  |
| `concept`        | Explains one idea shared across Help (explanation)        | `summary` (at most 280 characters, one or two plain sentences); optional `terms` (phrases used by `HELP-LINT-8`)                                  | `The idea`, `An example`, `Where it matters`                                                             |
| `metric`         | Explains one result measure (explanation)                 | None                                                                                                                                              | `What it measures`, `How to read it`, `Watch out for`                                                    |

Required H2s appear in the listed relative order, and the first H2 in the article is the first required one. Optional sections listed for an archetype, and any other H2s, may appear anywhere after it. `model-family` has an optional section `Settings these models share`.

Each section also holds its directive (checked by `HELP-LINT-4`):

- `Models in this family` contains `::children[model]`.
- `Settings` (model) contains `::model-settings`.
- `Settings at a glance` contains `::option-facts`.
- `Settings these models share`, when present, contains `::children[hyperparameter]`.

Templates in [`templates/help/{docType}.md`](templates/help/) mirror this table.

## 4. Paths and information architecture

Published paths are permanent. There are no aliases or redirects.

- Workflow guides keep `/help/{step}`. The two results workflow guides live at `/help/metrics/understanding-results` and `/help/metrics/comparing-models`. The Metrics section and its individual measure articles keep their existing paths.
- Sections are `/help/models`, `/help/concepts` and `/help/metrics`.
- A family is `/help/models/{family-slug}` and a model is `/help/models/{family-slug}/{model-id}`.
- An option is `/help/models/{family-slug}/{option-slug}` when it means the same thing for every installed model in that family, otherwise `/help/models/{family-slug}/{model-id}/{option-slug}`. `option-slug` is the kebab-case option name (`C` becomes `c`, `l1Ratio` becomes `l1-ratio`).
- Family slugs are a Samata-owned map keyed by the catalogue `familyId`: `linear` is `linear-models`, `neural-networks` is `neural-networks`, `trees` is `decision-trees`, `distance-based` is `nearest-neighbours`, `bayesian` is `naive-bayes` and `support-vector-machines` is `support-vector-machines`.
- Source files live at `content/{locale}/help/**/{slug}.md`; a `{dir}/index.md` serves the route `/{dir}`.

- **HELP-PATH-1** (build) — Kebab-case segments, depth at most 4 below `/help`, `index.md` maps to its directory, and `x.md` plus `x/index.md` together is an error.
- **HELP-PATH-2** (build) — Every path except `/help` has a parent article.
- **HELP-PATH-3** (build) — `docType` matches its path shape. The family slug, model id (in that family) and `option-slug = kebab(option)` are consistent with front matter, and every declared model's `MODEL_OPTION_POLICY` entry has the key `option`.

## 5. Writing rules

Rules marked `HELP-LINT-*` are checked by the audit; the rest are reviewed.

- **HELP-W-1** (review) — British English (with `HELP-LINT-1`).
- **HELP-W-2** (review) — Second person, active voice, sentence-case headings.
- **HELP-W-3** (review) — The opening paragraph says what the thing is and why it matters, in at most three sentences.
- **HELP-W-4** (review) — One idea per paragraph (`HELP-LINT-7` warns above 90 words).
- **HELP-W-5** (review) — Expand an abbreviation visibly on first use in each article, as "Expansion (ABBR)" (with `HELP-LINT-2`).
- **HELP-W-6** (review) — Machine tokens appear verbatim in backticks, even when spelled the US way.
- **HELP-W-7** (review) — UI labels are written as `:ui[Label]` and match the UI exactly (with `HELP-UI-1`).
- **HELP-W-8** (review) — Never hand-type defaults, choices, ranges or dependencies; use the generated blocks.
- **HELP-W-9** (review) — Name the source of a behaviour correctly. Samata limits such as the 5,000-iteration cap, the L-BFGS penalty restriction and `p` applying only to Minkowski are Samata choices, not web-ml behaviour.
- **HELP-W-10** (review) — Worked examples use a bundled sample dataset and name it.
- **HELP-W-11** (review) — Datasets about people (`adult-census`, `compas-recidivism`, `german-credit`, `credit-card-default`) are framed with their ethical context.
- **HELP-W-12** (review) — Say **practical equivalence**, not ROPE.
- **HELP-W-13** (review) — No UI screenshots, because they drift. Draw a concept diagram instead.
- **HELP-W-14** (review) — Link text makes sense out of context.
- **HELP-W-15** (review) — Formulas go only inside `:::details[Mathematical detail]`, as plain text or Unicode, with a sentence that says them in words.
- **HELP-W-16** (review) — Never promise future features.

Terminology carries forward the plain-English rules of the archived plan `plans/archive/plain-english-technical-terms.md` §§A–E: visible expansion on first use, plain machine tokens, **practical equivalence** rather than ROPE in learner prose, and `RESULT_TERM_COPY` left untouched.

## 6. Markdown and directives

Help Markdown forbids raw HTML. Directives form a closed registry: block `::name[label]`, container `:::name[label]` … `:::`, and inline `:name[label]`. An unknown directive fails the build. Directive labels are plain text; inline Markdown inside them is not parsed.

| Syntax                                     | Allowed in                                      | Output                                                                                                                                                                |
| ------------------------------------------ | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `::concept[{slug}]`                        | any except `concept`                            | A `concept-callout` aside with the concept's title, summary and a link to `/help/concepts/{slug}`. The slug must be a concept article.                                |
| `:::details[{summary}]` … `:::`            | any                                             | A `help-details` disclosure. The body may not contain headings, block directives or another `:::details`.                                                             |
| `::children` or `::children[{docType}]`    | `hub`, `section`, `model-family`                | A `help-children` list of direct child articles, optionally limited to one `docType`, sorted by `order`, then `title`.                                                |
| `::option-facts`                           | `hyperparameter` (at most once)                 | A facts table generated from the catalogue, the policy and the app copy.                                                                                              |
| `::terms[single]` or `::terms[comparison]` | The corresponding results workflow guide (once) | A glossary generated in source order from `RESULT_TERM_COPY`. Each entry includes the display label, any distinct expansion and the definition as escaped plain text. |
| `::model-settings`                         | `model` (at most once)                          | A `help-children` list of the model's exposed options in policy order.                                                                                                |
| `:ui[{label}]`                             | any                                             | A `ui-label` strong element for a label that appears in the interface.                                                                                                |

Because dprint re-indents a directive that sits directly after a list, quote or table, every block directive line and container fence starts in column 1 with a blank line (or the file edge) before and after it. Show directive syntax to readers in fenced code.

`::terms[single]` is for Understanding Results and uses the `both`, `single`, `cross-validation` and `binary` terms. `::terms[comparison]` is for Comparing Models and uses the `both` and `comparison` terms.

- **HELP-MD-1** (build) — No raw HTML. At most one H1: the first block, equal to the front-matter `title`, and stripped from the fragment. No skipped heading levels. A closed directive registry, and the placement and layout rules above: every block directive line and container fence starts in column 1 with a blank line (or the file edge) before and after it, and an unclosed `:::` or code fence fails.
- **HELP-META-1** (build) — Strict front matter per `docType` (§3).
- **HELP-LINK-1** (build) — Internal links resolve. Use `/about`, `/privacy`, `/help` or `/help/{kebab segments}` for full destinations. A Help article may also link to one of its own headings with `#heading` or to another Help article with `/help[/topic]#heading`. The ID is decoded once and must exactly match a compiled H2–H6 ID. IDs use Unicode letters, marks, numbers and hyphens. The stripped H1 is excluded. Empty or malformed fragments, whitespace, slashes in IDs, queries and relative paths are invalid. Cross-article targets must exist in the effective Help content for every locale receiving the source, including when either article falls back to the base locale.

## 7. Figures

A co-located `./{kebab-name}.svg` used as a standalone Markdown image becomes a figure with a caption when a title is given. The accessible name is the image `alt`, and the key takeaway is also stated in the prose. Each SVG starts with a full-size background `<rect>` and uses only the closed palette, because an `<img>` cannot read CSS custom properties. The palette mirrors `css/root.css` token values and is parity-tested. Figures are light-scheme only.

| Token           | Value     | Role       |
| --------------- | --------- | ---------- |
| `--surface`     | `#fff`    | background |
| `--stone-900`   | `#332923` | text       |
| `--neutral-700` | `#334155` | text       |
| `--blue-700`    | `#1d4ed8` | graphic    |
| `--green-700`   | `#15803d` | graphic    |
| `--amber-700`   | `#b45309` | graphic    |
| `--red-700`     | `#b91c1c` | graphic    |
| `--purple-700`  | `#7e22ce` | graphic    |

Text colours reach at least 4.5:1 and graphic colours at least 3:1 against every background (WCAG 1.4.3 and 1.4.11). The authoritative list is `HELP_SVG_PALETTE` in `scripts/help/svg-palette.ts`; this table must match it.

- **HELP-FIG-1** (build) — Images are standalone `./{kebab}.svg` that exist, with non-empty alt.
- **HELP-FIG-2** (build) — SVG safety and shape, before and after optimisation: SVG namespace root, `viewBox`, integer `width` and `height`, a `<title>`, and none of `script`, `style`, `foreignObject`, `image`, `style=`, `on*=`, or an `href`/`xlink:href` not starting with `#`.
- **HELP-FIG-3** (build) — No orphan SVGs.
- **HELP-LINT-5** (audit, error) — SVG colours (`fill`, `stroke`, `stop-color`, `color`) are `none` or a palette value, and the first painted element is a full-size `rect` in a palette `background` colour.
- **HELP-W-17** (review) — Every figure earns its place; it is not decoration.
- **HELP-W-18** (review) — Labels sit on the figure next to what they name.
- **HELP-W-19** (review) — Plotted functions are accurate. The reviewer checks at least three sample points.
- **HELP-W-20** (review) — Meaning never relies on colour alone.

## 8. Sources of truth

Facts come only from the installed `web-ml` public catalogue, its public declarations and Samata's own policy and copy. Writers get facts from `bun run audit:docs --facts {model-id}[.{option}]`, never by opening upstream files.

| Fact                                                                                 | Source                  |
| ------------------------------------------------------------------------------------ | ----------------------- |
| Description, default, `defaultBy`, `defaultNote`, enum values and `enumDescriptions` | The installed catalogue |
| Exposure, range domains, Samata caps, `activeWhen` and notes                         | `MODEL_OPTION_POLICY`   |
| UI label, hint, choice labels and note text                                          | `model-option-copy.ts`  |
| Result terms                                                                         | `RESULT_TERM_COPY`      |
| UI-linked Help paths                                                                 | `HELP_ROUTES`           |

The two results guides lock the ordered labels and definitions rendered by their own glossary. A change to a term used by only one view affects only that guide’s facts hash.

## 9. Quality gates

Four layers, each catching what it can check reliably.

- **Build.** Integrity and safety: paths, front matter, Markdown, links, figures and routes. These run in `bun run build` and `bun run content:check`.
- **Test.** `bun test` checks coverage, the facts lock, catalogue and family parity, UI labels, rule parity and zero audit errors.
- **Audit.** `bun run audit:docs` runs the same engine and adds warnings (readability, paragraph length, unlinked concepts), `--since` impact and `--facts`.
- **Review.** The rubric in §10. Readability formulas are warnings only.

The build rules `HELP-PATH-1` to `HELP-PATH-3`, `HELP-MD-1`, `HELP-META-1`, `HELP-LINK-1` and `HELP-FIG-1` to `HELP-FIG-3` and the audit rule `HELP-LINT-5` appear above, with the section they belong to. The remaining machine-checked rules:

- **HELP-ROUTE-1** (build) — Every `HELP_ROUTES` path has an article in the base locale. The error names the route path, not the file.
- **HELP-COV-1** (test) — Every `ClassifierId` has a `model` article declaring it or is pending.
- **HELP-COV-2** (test) — Every option whose policy kind is not `fixed`, `hidden` or `alias` has a hyperparameter article declaring (model, option) or is pending.
- **HELP-COV-3** (test) — A pending key that is documented, unknown or not exposed fails (the ratchet).
- **HELP-COV-4** (test) — Each (model, option) pair is declared by at most one article, and only for policy kinds other than `hidden` and `alias`.
- **HELP-FACT-1** (test) — Every article has a lock entry whose `contentHash` and `factsHash` match the current ones, and the lock has no entry without an article.
- **HELP-FACT-2** (audit, warning) — A lock entry has `status: unreviewed`. `audit:docs --require-reviewed` reports it as an error.
- **HELP-FAM-1** (test) — Every `ClassifierId`'s catalogue `familyId` has a slug.
- **HELP-UI-1** (test) — An article using `:ui[...]` declares `surfaces`. Every `:ui[label]` appears verbatim in at least one declared `surfaces` file, and every `surfaces` path exists.
- **HELP-RULE-1** (test) — Spec rule lines (build, test and audit) equal `HELP_RULES` by ID, layer and level.
- **HELP-LINT-1** (audit, error) — No US spellings from the closed list in `scripts/help/us-spellings.ts`, excluding code spans and blocks, URLs, front-matter keys and generated blocks.
- **HELP-LINT-2** (audit, error) — The first prose occurrence of each abbreviation in `scripts/help/abbreviations.ts` is inside "Expansion (ABBR)". Code spans are exempt.
- **HELP-LINT-3** (audit, error) — No `TODO`, `TBD`, `FIXME` or `XXX` in prose or link targets.
- **HELP-LINT-4** (audit, error) — Required archetype H2 sections are present with exact text in their listed relative order, starting with the first H2, and each holds its required directive (§3). Optional sections may appear after the first required H2.
- **HELP-LINT-6** (audit, warning) — Flesch–Kincaid grade above 11 for prose (excluding code, tables and generated blocks).
- **HELP-LINT-7** (audit, warning) — A paragraph longer than 90 words.
- **HELP-TERMS-1** (audit, error) — Each published results guide contains its matching `::terms` directive.
- **HELP-LINT-8** (audit, warning) — The first prose mention of a concept's `title` or `terms` outside that concept is neither linked to it nor inside its `::concept` callout.

## 10. Review rubric

Each dimension is scored 1–5 with evidence. An article passes only with at least 4 on every dimension and 5 on `HELP-REV-1`. Anchors describe scores 1, 3 and 5.

- **HELP-REV-1** (review) — Accuracy and grounding: matches the facts bundle, invents nothing, figures are correct. 1: contradicts the facts or invents behaviour. 3: accurate but with unsourced claims or a minor mismatch with the facts. 5: every claim traces to the facts bundle or a cited source, and every figure checks out.
- **HELP-REV-2** (review) — Learner fit: plain English, jargon defined or linked, a concrete example, depth disclosed progressively. 1: assumes expertise. 3: mostly plain with some undefined terms or no example. 5: a first-time learner can follow it, and an expert can skip ahead.
- **HELP-REV-3** (review) — Structure and findability: the archetype does its job, headings are informative, links are useful. 1: sections missing or misleading. 3: the archetype is followed but headings or links are weak. 5: a reader finds what they need from headings alone, and every link earns its place.
- **HELP-REV-4** (review) — Explanation quality: covers why, when and trade-offs, and addresses one likely misconception. 1: states what, not why. 3: covers why but not trade-offs, or no misconception. 5: covers why, when and trade-offs, and corrects a likely misconception.
- **HELP-REV-5** (review) — Figures and multimodality: Mayer principles, with alt, caption and prose agreeing. 1: decorative or misleading figures. 3: useful figures with weak labelling or redundant text. 5: each figure is segmented, signalled and labelled in place, and alt, caption and prose agree.
- **HELP-REV-6** (review) — Accessibility and inclusion: link purpose, table headers, no colour-only meaning, responsible framing. 1: fails WCAG checks a reviewer can see. 3: accessible with minor gaps in framing or table markup. 5: no barriers found, and datasets about people carry their ethical context.

## 11. Maintenance triggers

| Event                                                                                                   | What fails or reports                                                                                                          | Required action                                                                                                                    |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| web-ml adds a classification model                                                                      | `MOD-CAT-2` (installed classification ids equal `ClassifierId` plus `UNSUPPORTED_CLASSIFICATION_MODELS`)                       | Support it or record why not. Once supported, `HELP-COV-1`, `HELP-COV-2` and `HELP-FAM-1` apply.                                   |
| web-ml adds an option to a supported model                                                              | `WML-P1-OPT-1`, then `HELP-COV-2` if the policy exposes it                                                                     | Classify it in the policy. Write and lock the article, or `docs:lock --add-pending` it.                                            |
| web-ml changes a default, enum, `appliesWhen`, `defaultBy`, `enumDescriptions` or description           | `HELP-FACT-1` "facts changed" on each affected article                                                                         | The generated rows update themselves. Check the prose against `--facts`, `docs:lock`, then an independent `docs:accept`.           |
| Samata changes policy exposure, domain, cap, notes or a function-valued condition                       | `HELP-COV-2`, `HELP-COV-3` or `HELP-FACT-1`                                                                                    | As above.                                                                                                                          |
| A UI label, hint or note changes in `model-option-copy.ts`                                              | `HELP-FACT-1`                                                                                                                  | Check the prose uses the new wording, `docs:lock`, then `docs:accept`.                                                             |
| Results terminology changes in `result-term-copy.ts`                                                    | `audit:docs --since main` lists the published results guides. `HELP-FACT-1` flags each guide whose generated glossary changes. | Check the prose against the current Results wording, then run `docs:lock` and independent `docs:accept` for the affected articles. |
| Any other UI label referenced by `:ui[...]` changes                                                     | `HELP-UI-1`                                                                                                                    | Update the article, `docs:lock`, then `docs:accept`.                                                                               |
| A documented UI surface file is moved or deleted                                                        | `HELP-UI-1`                                                                                                                    | Update `surfaces`, then `docs:lock`.                                                                                               |
| A plan changes a documented surface                                                                     | [`decision-checklist.md`](decision-checklist.md) item and the `audit:docs --since main` impact list                            | The plan lists affected articles under Specification changes and updates them in its sync task.                                    |
| A UI Help link is added                                                                                 | `HELP-ROUTE-1` (registry) or the index lookup (entry points)                                                                   | Use `HELP_ROUTES` or the index, never a literal.                                                                                   |
| A design token used by the palette changes                                                              | `tests/help-svg-palette.test.ts`                                                                                               | Update the palette and affected SVGs, `docs:lock`, then `docs:accept`.                                                             |
| An article is edited                                                                                    | `HELP-FACT-1` "edited since review"                                                                                            | `docs:lock` (status becomes `unreviewed`), then an independent `docs:accept`.                                                      |
| A corpus plan closes or a web-ml upgrade lands                                                          | `audit:docs --require-reviewed`                                                                                                | Every article is reviewed.                                                                                                         |
| `.bun-version` changes (Bun transpiles function source, so `String(fn)` may change)                     | `HELP-FACT-1` "facts changed" on articles whose facts contain functions                                                        | Confirm with `git diff` that `model-presentation-policy.ts` is unchanged, `docs:lock`, then a quick independent `docs:accept`.     |
| The dprint CLI or its pinned markdown plugin in `dprint.json` changes (update `DPRINT_VERSION` with CI) | `HELP-FACT-1` "edited since review" on reformatted articles                                                                    | Run `docs:lock` (which reformats), confirm the diff is whitespace only, then a quick independent `docs:accept`.                    |
| The standard gains or retires a checked rule                                                            | `HELP-RULE-1`                                                                                                                  | Update `HELP_RULES` and the checker in the same change.                                                                            |

## 12. Authoring and review procedure

This is the contract the `write-help` and `review-help` skills implement. They cite rule IDs and never restate them.

1. Pick work from `bun run audit:docs` (the pending list and unreviewed articles) or `--since` (impact).
2. Get facts from `bun run audit:docs --facts {model-id}[.{option}]`.
3. Copy the archetype template from [`templates/help/`](templates/help/).
4. Write the article and its figures.
5. Run `bun run content:check` to compile and validate the authored articles and figures. Run `bun run audit:docs` to check the writing rules and identify coverage and review work.
6. Run `bun run docs:lock --agent '{Agent (model)}' {path…}`. This records the hashes as `unreviewed` and removes the pending keys the article now documents. The writer never runs `docs:accept`.
7. An independent reviewer in a fresh session scores the rubric with evidence. On a pass, the reviewer runs `bun run docs:accept --reviewer '{Agent (model)}' {path…}`, which refuses if the hashes are stale. On a fail, the reviewer returns findings by rule ID, and the writer revises and locks again.
