# Specification context quick wins from the 2026-11-30 documentation audit

**Status:** ready | **Updated:** 2026-11-30T13:29:45Z
**Authors:** Claude Code (claude-opus-5-5) | **Created:** 2026-11-30T10:14:25Z
**Verified by:** Claude Code (claude-opus-5-5) | **Verified:** 2026-11-30T13:29:45Z | **Verification:** approved
**Verified hash:** sha256:497387c830b775b5337e0ba63fe076043458623580540399f6fda6ddd203ac52
**Implementation verified by:** — | **Implementation verified:** —

**History:** [history/spec-context-quick-wins.md](history/spec-context-quick-wins.md)

## Goal

**Current behaviour:** A read-only specification and agent-instruction audit on 2026-11-30 (baseline `main` at `688c727`) found that agents load avoidable bytes and stale guidance. Two large active plans still keep their review history, implementation log and change log inline: `web-ml-phase-6-model-specific-results.md` (35,797 of 192,412 bytes) and `live-training-metrics.md` (8,597 of 56,673 bytes). Two normative specifications carry historical sections: `state-and-storage.md` §10 (7,256 bytes), the §8 history clauses and the struck §11 Q1, plus `app-state-and-navigation.md` §1.3–1.4 (2,628 bytes) and the answered §12 questions. `AGENTS.md` L41 cites `bunx tsgo --noEmit`, but tsgo appears in neither `package.json` nor `.github/workflows/ci.yml`. `AGENTS.md` L54 omits the `plans:records` gate, which `main` already registers in `package.json`. Six Markdown links have broken fragments. The `README.md` release example (L237) uses a `--notes` argument that `scripts/release.ts` rejects. The README CI list (L249–252) names `test:e2e` where CI runs `test:e2e:blocking`. `.gemini/config.json` grants Antigravity `read_file(../web-ml/)`, which is wider than the `AGENTS.md` upstream boundary. No check covers links or anchors in `specification/` or the root Markdown files.

**Target behaviour:** The two plans keep their history in `specification/plans/history/` sidecars, unless the tool refuses. The listed historical sections are gone from the normative specifications, and every normative rule they held now sits in its governing section. The `AGENTS.md` command lines match `package.json`. All six anchors resolve. The README release and CI wording match `scripts/release.ts` and `ci.yml`. The Antigravity grant covers only the public upstream paths. A Bun unit test, run by `bun run check` and therefore CI, fails on any broken relative link or fragment in the checked Markdown set. The audit's deferred, non-quick-win items are recorded in `specification/plans/BACKLOG.md` with the audit's figures.

**Why:** These cuts cost little and reduce what every create-plan, verify-plan and verify-implementation run reads, by roughly 44 KB of plan history and 11 KB of specification history. They also remove instructions that send agents to commands that don't exist or to anchors that don't resolve. The guard stops broken anchors from returning.

## Scope

**In scope**

- Audit item 1: run `bun run plans:records history-split` on `specification/plans/web-ml-phase-6-model-specific-results.md` and `specification/plans/live-training-metrics.md`.
- Audit item 4, the stale line only: correct `AGENTS.md` L41, and register `bun run plans:records` among the L54 plan gates so the tasks below can run under the implement skill's command restriction.
- Audit item 6: delete `state-and-storage.md` §10, the §8 history clauses and §11 Q1, and `app-state-and-navigation.md` §1.3–1.4 and the answered §12 items, moving every normative statement to its governing section first.
- Audit item 12-F2: fix the six broken anchors.
- Audit item 12-F5, partly: correct the README release command and the CI job list. The `SECURITY.md` row goes to the backlog.
- Audit item 13, the `.gemini` grant: narrow it to the three public upstream paths (maintainer decision, 2026-11-30).
- A deterministic link and anchor guard, `tests/spec-links.test.ts`.
- Backlog rows for the deferred audit items (maintainer decision, 2026-11-30: create `BACKLOG.md` on `main` now).

**Out of scope**

- History splits of `beta-release-and-ci-cd.md`, which a parallel `/verify-implementation` session is closing, and of `comprehensive-help-documentation.md`. The live `plan/comprehensive-help-documentation` branch is 3 commits ahead of `main`, so splitting on `main` would conflict. That split goes to the backlog.
- Audit item 2 (closing `beta-release-and-ci-cd`), which another session owns.
- Audit item 3 (plans index archive split, owned by agent-workflow), item 5 (visual-design registers), item 7 (source-copy pointers), item 8 (prose-to-test gates), item 9 and 12-F1 (TODO/HUMAN reconciliation) and item 10 (runbook moves). All are recorded in `BACKLOG.md` by T8.
- The broader `AGENTS.md` trim (rest of item 4). It is backlogged by T8.
- `data-ingestion.md` L22 and L28, which the audit called "legacy notes". They are normative compatibility rules: the reading of datetime metadata stored before `date` and `time` existed, and the v2 store upgrade. They stay.
- Items 11, 12-F3, F4, F7, F8 and F9, 13 (other than the `.gemini` grant) and 14. These stay in the audit report and are not planned here.
- Product code, styles and mockups.

**Constraints and invariants**

- **Must not touch:** `src/`, `css/`, `content/`, `public/`, `specification/mockups/`, `specification/plans/archive/`, `specification/plans/beta-release-and-ci-cd.md`, `specification/plans/comprehensive-help-documentation.md`, `.claude/` — out of scope or owned by other sessions; `.claude/` is also read-only in the sandbox.
- History sections are excluded from the review fingerprint. `history-split` refuses any split that would change the fingerprint or the `plans:check` result, so a `ready-for-review` or `ready` plan keeps its approval. A refusal is an acceptable outcome for each plan.
- Normative content is moved, never dropped. If the governing section already states a rule, the historical copy is deleted. If the governing section says something different, the governing section stands and the historical copy is not imported; record the difference in the log.
- British English. Markdown formatting is applied by the pre-commit hook (dprint); do not hand-pad tables.

## Required reading

- `AGENTS.md` L36–56 — Verification Commands and Plan gates (T1).
- `specification/state-and-storage.md` §2, §3 (L28–298), §8–§11 (L399–end) — T3.
- `specification/app-state-and-navigation.md` §1 (L13–61), §6.1, §6.4, §8.4, §10 (L552–570), §12 (L613–end) — T3.
- `README.md` L226–256 and `.github/workflows/ci.yml` — T5.
- `scripts/release.ts` L8, L128–156, L190–204 — the release arguments (T5).
- `tests/known-failures.test.ts` L1–4, L147–148 and `scripts/config.ts` — the test import pattern and `ROOT_DIR` (T7).

## Codebase context

Facts verified on 2026-11-30 by `codebase-scout` and by direct reads of specification files.

- **Relevant specifications:**
  - `specification/state-and-storage.md` §10 is a nine-row table. Rows 1–3 and 6–9 are already governed elsewhere: workflow-steps §3, app-state §4, §3 and §9 here, and the sample and upload sources. Row 4 holds one rule found nowhere else: the temporal subtype is a type, while integer-ness, date order, epoch unit and time precision are statistics. Row 5 holds another: one active dataset is a policy enforced after a successful upload.
  - `state-and-storage.md` L7 links `#11-open-questions`, and `specification/TODO.md` L47 labels `state-and-storage.md §11`. No other non-archived reference exists.
  - In `app-state-and-navigation.md` §1.3, every bullet is governed elsewhere except two: "reducers are deterministic and synchronous" and "never mutate arrays/objects in place". The others are covered by §10 L554, G5 (L36), §9.3 and §6.4. §1.4's "Replaced by" cells all cite governing sections.
  - Every answered §12 item is governed: Change Dataset in §6.1 L329, `reopenSection` and cancel in §10, confirm-and-discard in §6.4 and NAV-AC-6, latest-per-step scroll memory in §8.4 L499, the results link in `workflow-steps.md`. Items 1d, 3 and 5 stay open.
- **Broken anchors** (verified by a prototype of the T7 guard; the audit's `HUMAN.md` L24 resolves and is not broken):

  | Location                              | Link                                                                  | Correct target                                                                                            |
  | ------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
  | `specification/visual-design.md` L110 | `COMPONENTS.md#62-shared-style-modules`                               | `COMPONENTS.md#6-styles-and-design-tokens` (§6.2 is a bold paragraph, not a heading)                      |
  | `specification/visual-design.md` L131 | `components/card.md#54-changes-from-the-mockup-css`                   | None: card.md §5.4 is now "Normative CSS (`cardStyles`)" and lists no changes, so drop the example clause |
  | `specification/visual-design.md` L158 | `components/button.md#q3`                                             | `components/button.md#12-open-questions-human-to-answer-agents-must-not-resolve`                          |
  | `specification/visual-design.md` L166 | `app-state-and-navigation.md#56-focus-management-after-navigation`    | `app-state-and-navigation.md#56-document-title-and-focus`                                                 |
  | `specification/HUMAN.md` L85          | `plans/web-ml-classification-integration.md#interfaces-and-behaviour` | `plans/web-ml-classification-integration.md#scope` (holds the roadmap and the WR ledger)                  |
  | `specification/HUMAN.md` L143         | `plans/web-ml-classification-integration.md#codebase-context`         | `plans/web-ml-classification-integration.md#risks-and-open-questions`                                     |

- **Relevant implementation:**
  - `scripts/release.ts` L8 accepts `prerelease | patch | minor | major`. L190–198 accept one bump and an optional `--dry-run`; any other argument throws `Unexpected argument` (L196). Release notes come from `CHANGELOG.md` `## [Unreleased]` (L128–156).
  - `.github/workflows/ci.yml` defines four jobs:
    - `verify` (L19): checksum, install, `content:check` (L45), changed-file Prettier and dprint checks (L52–62), `lint`, Playwright install, `check`, `deploy:dry-run`, `test:stories`.
    - `e2e` (L82): `SAMATA_SKIP_KNOWN_FAILURES: '1'` with `bun run test:e2e:blocking --project="$PROJECT"` (L124) across three browsers, `fail-fast: false`.
    - `advisory` (L126): `bun run test:e2e:advisory` in Chromium, `continue-on-error: true`.
    - `deploy` (L161): `needs: [verify, e2e]`, on push to `main`.
  - `package.json` L23: `typecheck` is `tsc --noEmit`. No tsgo or `@typescript/native-preview` reference exists anywhere.
  - `.gemini/config.json` is the only `.gemini/` file. Its L4 is `"allow": ["read_file(./)", "read_file(../web-ml/)"]`.
  - `scripts/markdown.ts` L322–374 checks only same-file fragments, and only for `content/`. Its slugger (L101–125, unexported) strips `_` and collapses hyphens, so it is not GitHub-compatible and must not be reused for specification links.
  - No test reads `specification/` Markdown except `tests/known-failures.test.ts` L147–148.
  - Staged `specification/` changes do not trigger `content:check --staged` (`scripts/check-content.ts` L6, L18).
- **Plan records tool:** `history-split` lives in `$HOME/.agents/skills/create-plan/scripts/plan_records.py` L227–287 and is registered as `plans:records` in `main`'s `package.json`. It takes a plan **path**, writes `specification/plans/history/<slug>.md` with the three sections byte for byte, and inserts the `**History:**` pointer. It refuses archived plans, existing pointers, existing sidecars, missing or duplicate sections, and any change to the check result or fingerprint. The history sections of both target plans contain no relative links, so moving them one directory down breaks nothing.
  - `backlog-add --key --summary --source…` (L166–176) creates `BACKLOG.md` in format 1 when it is absent. Each source must be an existing repository-relative file, optionally with a `#fragment`, and may belong to only one key.
- **Live branches** (`bun run git:status` and `git rev-list main..<branch>` on 2026-11-30):
  - `plan/comprehensive-help-documentation` is 3 ahead.
  - `plan/beta-release-and-ci-cd` is 17 ahead.
  - `plan/workflow-records-adoption` is 7 ahead, including an unlanded closure. Its tip creates `specification/plans/BACKLOG.md` and edits `specification/HUMAN.md` and `AGENTS.md`.
  - There are no branches for the two plans T2 splits.
- **Tests and commands:** `bun run check` (`tsc --noEmit && bun test`) runs `tests/*.test.ts` and is the CI `verify` step. `bun test tests/spec-links.test.ts` runs the new guard alone. `bun run plans:check <plan>` validates plans.
  - Baseline from the prototype guard, which checked 69 files with notes included: the six anchors above, plus one placeholder link in `specification/notes/help-seed/mlp-activation/activation.md` L3. Links that leave the repository (sibling `../../web-ml/…` and `../../agent-workflow/…`) are skipped. No reference-style link definitions exist in the checked set.
- **Web guidance:** None — no browser-platform change.
- **Visual reference:** None.
- **Domain skills:** None — no Lit, dataset or web-platform work.
- **Assumptions requiring verification:**
  - Whether Antigravity's `permissionGrants` accept single-file `read_file(...)` entries can't be tested in this environment. T6 adds a `HUMAN.md` item for the maintainer to confirm it.
  - Whether `history-split` succeeds on these two plans was not tried: a throwaway dry run was denied in the planning sandbox. A refusal is acceptable (T2).

## Technical decisions

| Decision                              | Chosen approach and rationale                                                                                                                                                                                                                                                                                                                         | Rejected alternative / trade-off                                                                                                                 |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Split targets                         | Only `web-ml-phase-6-model-specific-results` and `live-training-metrics`. Neither has a `plan/<slug>` branch or an in-flight session.                                                                                                                                                                                                                 | Including `comprehensive-help-documentation` (the largest history at 66,940 bytes). It conflicts with its live plan branch, so it is backlogged. |
| Split mechanism                       | `bun run plans:records history-split <path>` only; never move history by hand. The tool preserves the fingerprint, and an approved plan therefore stays approved.                                                                                                                                                                                     | Manual cut and paste, which could alter fingerprinted sections.                                                                                  |
| Plan-gate registration                | Add `bun run plans:records` to `AGENTS.md` L54 in T1, before T2 and T8 use it. The implement skill may run only commands that `AGENTS.md` lists.                                                                                                                                                                                                      | Leaving it unlisted, which would block T2 and T8 under the shell restriction.                                                                    |
| Normative content in deleted sections | Move it into the governing section named per task; the governing section wins on conflict.                                                                                                                                                                                                                                                            | Deleting whole sections blind, which would lose two `state-and-storage` rules and two `app-state` rules.                                         |
| Section numbering                     | Renumber `state-and-storage` §11 to §10 and update its two inbound references (L7 and `TODO.md` L47). `app-state` keeps §1.1–1.2 and needs no renumbering.                                                                                                                                                                                            | Leaving a gap at §10, which reads like missing content.                                                                                          |
| `data-ingestion.md` L22 and L28       | Keep them. They define legacy-read behaviour and the v2 upgrade.                                                                                                                                                                                                                                                                                      | Deleting them as the audit suggested, which would drop a normative compatibility rule.                                                           |
| L131 card example                     | Drop the false "as card.md §5.4 already does" clause and keep the rule.                                                                                                                                                                                                                                                                               | Pointing at §5.4 Normative CSS, which doesn't list changes from the mockup.                                                                      |
| Guard form                            | A Bun unit test, `tests/spec-links.test.ts`, inside `bun run check`. It blocks in CI and needs no new script, dependency or CI step.                                                                                                                                                                                                                  | A `scripts/` CLI plus a new CI step, which costs more and is easier to skip.                                                                     |
| Guard slug rule                       | A test-local GitHub-compatible slugger: strip HTML tags, replace `[text](url)` with `text`, lowercase, remove every character except Unicode letters, numbers, spaces, `_` and `-`, map each space to `-`, and suffix duplicates `-1`, `-2`. Explicit `<a id>` or `<a name>` and any HTML `id="…"` also count as anchors. GitHub renders these files. | Reusing `scripts/markdown.ts`'s slugger, which drops `_` and collapses hyphens, so it differs from GitHub.                                       |
| Guard file set                        | `specification/**/*.md` except `specification/plans/archive/` (frozen records) and `specification/notes/` (inbox drafts with deliberate placeholders), plus regular, non-symlink root `*.md` files. Skipping symlinks avoids checking `CLAUDE.md` → `AGENTS.md` twice.                                                                                | Including notes or archives, which would fail on frozen or draft text that no one maintains.                                                     |
| Out-of-repo links                     | Skip any relative link that resolves outside the repository root. Sibling checkouts are absent in CI and nested worktrees.                                                                                                                                                                                                                            | Checking them, which would make the result depend on the checkout.                                                                               |
| Gemini grant                          | `read_file(./)`, `read_file(../web-ml/specification/public-api/)`, `read_file(../web-ml/dist/index.d.ts)`, `read_file(../web-ml/index.ts)`. These are the paths the `AGENTS.md` upstream boundary allows.                                                                                                                                             | Dropping the grant, which would stop Antigravity's contract checks (maintainer chose narrowing).                                                 |
| Backlog location                      | Create `specification/plans/BACKLOG.md` on `main` through `plans:records backlog-add` (maintainer decision). The tool renders format 1, so a later landing of `plan/workflow-records-adoption` resolves its add/add conflict as a union of rows.                                                                                                      | Waiting for that branch, which has been unlanded since 2026-11-25.                                                                               |

### Interfaces and behaviour

**`tests/spec-links.test.ts`**

- **File set:** discover files with `node:fs/promises` `readdir(ROOT_DIR, { recursive: true, withFileTypes: true })` filtered to the file set above, or an equivalent `Bun.Glob`. Import `ROOT_DIR` from `../scripts/config`. Sort the list so failures are reported in a stable order.
- **Ignored text:** skip lines inside fenced blocks. A fence is a line matching ``^\s*(\``{3,}|~{3,})`, so indented fences inside list items count. Remove inline code spans before matching.
- **Links:**
  - Match inline links and images, `](target)` with an optional `"title"` and with `<…>` brackets stripped. Also match reference definitions, `^\s{0,3}\[label\]: target`.
  - Ignore targets with a URL scheme (`/^[a-z][a-z0-9+.-]*:/i`, so `http:`, `https:` and `mailto:`).
  - Split each remaining target at `#` and percent-decode both parts. An empty path means the same file.
  - If the resolved path is outside `ROOT_DIR`, skip the link.
  - If the resolved path does not exist, report `missing file`.
  - If a fragment is present and the target is a `.md` file whose anchor set lacks it, report `missing anchor`. Fragments on other file types aren't checked.
- **Anchor set:** slug every ATX heading line (`^#{1,6}[ \t]+text`, ignoring closing `#`s) outside fences with the slug rule, plus every explicit anchor. Cache anchor sets per file.
- **Failure output:** the test fails with every problem listed, one per line as `<repo-relative file>:<line> <target> — missing file|missing anchor`.
- **Unit cases** in the same file, run against inline fixtures:
  - The slug of ``## 5.4 Normative CSS (`cardStyles`)`` is `54-normative-css-cardstyles`.
  - A repeated heading yields `-1`.
  - `<a id="x"></a>` counts as an anchor.
  - A link inside a fenced block, an indented fenced block or an inline code span is ignored.
  - `https:` links and links that resolve outside the root are ignored.
  - A wrong fragment on an existing file is reported.
- **Exports:** no exported symbols, so no TSDoc obligation.

## Specification changes

- [ ] `specification/state-and-storage.md` §2, §3, §8, §10–§11 — §10 "Inconsistencies Found" is removed. Its rows 4 and 5 now live in §3 and §2. §8 states the current rules without phase or history narrative. The open questions become §10, with the answered Q1 removed. Status unchanged.
- [ ] `specification/app-state-and-navigation.md` §1, §10, §12 — §1.3–1.4 are removed, and their two ungoverned rules now sit in §10's introduction. §12 lists only open questions. Status unchanged.
- [ ] `specification/visual-design.md` L110, L131, L158, L166 and `specification/HUMAN.md` L85, L143 — every link resolves.
- [ ] `specification/TODO.md` L47 — the label reads `state-and-storage.md §10`.
- [ ] `specification/testing.md` §Unit and Component Testing — states that `tests/spec-links.test.ts` checks relative links and anchors in the specification and root Markdown, excluding archived plans and notes.
- [ ] `specification/plans/BACKLOG.md` — created, with the nine deferred rows from T8.
- [ ] `specification/HUMAN.md` §7 — holds the Antigravity grant confirmation item, and the Updated date is refreshed.

## Implementation tasks

### T1 — Correct the AGENTS.md command lines

- **Depends on:** None
- **Risk:** routine
- **Likely files:** `AGENTS.md`
- **Must not touch:** `CLAUDE.md` — it is a symlink to `AGENTS.md`
- **Implementation:**
  - Replace L41 with ``- `bun run typecheck` — TypeScript check (`tsc --noEmit`).``.
  - In the L54 **Plan gates** bullet, insert `` `bun run plans:records` (history split and backlog records), `` after `` `bun run plans:close` ``, keeping the sentence grammatical ("…, `bun run plans:close` and `bun run plans:records` (history split and backlog records); branches: …").
  - Change nothing else in `AGENTS.md`.
- **Acceptance criteria:**
  - [ ] `AGENTS.md` no longer contains `tsgo`.
  - [ ] L54 names `bun run plans:records`, and `package.json` on the plan branch defines the `plans:records` script.
  - [ ] `git diff` for `AGENTS.md` shows only those two lines.
- **Verification:** `bun run format:check`
- **Progress:** [ ] Not started

### T2 — Split history into sidecars for two active plans

- **Depends on:** T1
- **Risk:** needs care — must not invalidate any approval
- **Likely files:** `specification/plans/web-ml-phase-6-model-specific-results.md`, `specification/plans/live-training-metrics.md`, `specification/plans/history/web-ml-phase-6-model-specific-results.md`, `specification/plans/history/live-training-metrics.md`
- **Must not touch:** `specification/plans/comprehensive-help-documentation.md`, `specification/plans/beta-release-and-ci-cd.md`, `specification/plans/archive/` — excluded plans
- **Implementation:**
  - First run `bun run git:status`. Skip a plan, and record the skip in the log, if a `plan/<slug>` branch now exists for it or its index status changed since 2026-11-30.
  - Run `bun run plans:records history-split specification/plans/web-ml-phase-6-model-specific-results.md`, then the same for `specification/plans/live-training-metrics.md`.
  - If the tool refuses, record its exact message in the log and leave that plan untouched. Never edit history by hand to get past a refusal.
  - After each successful split, run `bun run plans:check` on the plan and compare its status line with its row in `specification/plans/README.md`.
- **Acceptance criteria:**
  - [ ] Each plan either has a `**History:**` pointer and a sidecar holding exactly the three sections, or is unchanged with the refusal logged.
  - [ ] Each split plan's `**Status:**` and `**Verified hash:**` lines are byte-identical to before.
  - [ ] `bun run plans:check` passes for each split plan.
- **Verification:** `bun run plans:check specification/plans/web-ml-phase-6-model-specific-results.md`, `bun run plans:check specification/plans/live-training-metrics.md`
- **Progress:** [ ] Not started

### T3 — Move history out of the normative state and navigation specs

- **Depends on:** None
- **Risk:** needs care — normative rules must survive the deletion
- **Likely files:** `specification/state-and-storage.md`, `specification/app-state-and-navigation.md`, `specification/TODO.md`
- **Must not touch:** `specification/data-ingestion.md` — L22 and L28 are kept deliberately
- **Implementation:**
  - **`state-and-storage.md`**
    1. **§3:** after the closing fence of the main schema block, before `### Training Setup on the v1 wire`, add one paragraph carrying the §10 row 4 rule unless §3 prose already states it. The paragraph says that inference and persisted dataset metadata use the same `ColumnType` union. The temporal subtype (`date`, `time` or `datetime`) is a type. Numeric integer-ness, date order, epoch unit and time precision are column statistics, not separate types. Sample metadata is defined in `sample-datasets.md` (link it relative to `state-and-storage.md`).
    2. **§2:** add one sentence carrying the §10 row 5 rule: `data-ingestion.md` is canonical for the IndexedDB stores, and only one dataset is active at a time, a policy enforced after a successful upload.
    3. **Row 7 check:** confirm that `workflow-steps.md` Load Data offers only sample datasets and CSV upload. If it doesn't say so, add that sentence to `app-state-and-navigation.md` §6.1.
    4. **Delete §10** "Inconsistencies Found and How They Are Resolved", heading and table.
    5. **§8 bullet 1:** delete the clause from ``; the earlier \``ml_app_fsm_state_v1\` key`` to the end of the sentence, leaving "``STORAGE_VERSION``is``1`."
    6. **§8 bullet 2:** replace it with "`STORAGE_VERSION` changes only when a persisted blob changes shape. A bump discards every user's state, because no migration exists."
    7. **§8 phase framing:** "Phase 3 keeps localStorage at v1 and IndexedDB at v2." becomes "localStorage stays at v1 and IndexedDB at v2."; "Phase 5 retains the v1 wire version." becomes "Comparison preferences stay on the v1 wire." Keep every other sentence of §8, including the historical-v1-blob rule.
    8. **§11:** delete the struck Q1, renumber the heading to `## 10. Open Questions`, and change L7's link to `[§10](#10-open-questions)`.
  - **`TODO.md`:** change the L47 label to `state-and-storage.md §10`.
  - **`app-state-and-navigation.md`**
    1. **§10 introduction:** append "Reducers are deterministic and synchronous, and actions never mutate arrays or objects in place." to the paragraph that begins "State changes occur only through exported action functions".
    2. **Delete §1.3 and §1.4** (L39–60, both headings and the table). Keep the `---` before `## 2.`.
    3. **§12:** delete the struck, answered items: 1a–1c, 2, 4, 6 and 7. Keep the intro line, item 1 holding only its open "warning bar" sub-item, item 3 and item 5, renumbered 1–3.
- **Acceptance criteria:**
  - [ ] `state-and-storage.md` has no "Inconsistencies Found" heading or `ml_app_fsm_state_v1`, and no §8 bullet begins with "Phase".
  - [ ] The row 4 temporal-statistics rule and the row 5 one-active-dataset rule each appear once, in §3 and §2.
  - [ ] `app-state-and-navigation.md` has no `### 1.3` or `### 1.4` heading. §10's introduction states the reducer and immutability rule. §12 contains no `~~`.
  - [ ] `state-and-storage.md` L7 and `TODO.md` L47 point to the renumbered §10.
  - [ ] Together the two files shrink by at least 9,000 bytes (`wc -c` before and after, recorded in the log).
- **Verification:** `bun run format:check`; `bun test tests/spec-links.test.ts` after T7
- **Progress:** [ ] Not started

### T4 — Fix the six broken anchors

- **Depends on:** None
- **Risk:** routine
- **Likely files:** `specification/visual-design.md`, `specification/HUMAN.md`
- **Must not touch:** `specification/components/`, `specification/COMPONENTS.md`, `specification/plans/web-ml-classification-integration.md` — fix the links, not the targets
- **Implementation:** apply the "Correct target" column of the broken-anchors table in Codebase context.
  - Keep each visible label (for example "COMPONENTS.md §6.2", "button.md Q3", "§5.6").
  - For L131, the sentence becomes `Every plan or component spec that ports mockup CSS lists its "Changes from the mockup CSS".`
  - Re-locate lines by link text if line numbers have drifted.
- **Acceptance criteria:**
  - [ ] None of the six old fragments remains in either file.
  - [ ] Each new fragment matches a heading slug in its target file.
- **Verification:** `bun run format:check`; `bun test tests/spec-links.test.ts` after T7
- **Progress:** [ ] Not started

### T5 — Correct the README release and CI instructions

- **Depends on:** None
- **Risk:** routine
- **Likely files:** `README.md`
- **Must not touch:** `scripts/release.ts`, `.github/workflows/ci.yml` — the README follows them
- **Implementation:**
  - Change L237 to `bun run version:release patch`.
  - Extend L234's sentence to say that the release notes are the `## [Unreleased]` section of `CHANGELOG.md`, and that the script accepts only the bump and an optional `--dry-run`.
  - Rewrite the numbered CI list (L249–252) so it names the four jobs (`verify`, `e2e`, `advisory`, `deploy`) and their `bun run` scripts and environment variables exactly as `.github/workflows/ci.yml` runs them:
    - `verify` gains `content:check` and the changed-file dprint Markdown check.
    - `e2e` runs `SAMATA_SKIP_KNOWN_FAILURES=1 bun run test:e2e:blocking --project=<browser>`.
    - `advisory` runs `bun run test:e2e:advisory` in Chromium and does not block.
    - `deploy` needs `verify` and `e2e`.
  - Change no other README sections.
- **Acceptance criteria:**
  - [ ] Every `bun run <script>` in the release and CI sections is a `package.json` script, and the release examples pass `scripts/release.ts`'s argument check (L190–204).
  - [ ] Every script name in the CI list appears in `ci.yml` under the same job.
- **Verification:** `bun run version:release prerelease --dry-run`, `bun run format:check`
- **Progress:** [ ] Not started

### T6 — Narrow the Antigravity upstream read grant

- **Depends on:** None
- **Risk:** routine
- **Likely files:** `.gemini/config.json`, `specification/HUMAN.md`
- **Must not touch:** `.codex/`, `.claude/` — other agents' settings are out of scope
- **Implementation:**
  - Set the `allow` array to `["read_file(./)", "read_file(../web-ml/specification/public-api/)", "read_file(../web-ml/dist/index.d.ts)", "read_file(../web-ml/index.ts)"]`, with formatting unchanged.
  - Add to `HUMAN.md` §7, in the file's item format: `- [ ] **Confirm narrowed Antigravity read grants (spec-context-quick-wins):** In Antigravity, check that the three public web-ml paths are readable and that other ../web-ml paths are refused. Non-blocking. Recommended: if single-file grants are unsupported, keep the public-api directory grant and drop the file entries. → [plan](plans/spec-context-quick-wins.md#t6--narrow-the-antigravity-upstream-read-grant)`.
  - Refresh `**Updated:**` in `HUMAN.md`.
- **Acceptance criteria:**
  - [ ] `.gemini/config.json` parses as JSON and contains no `read_file(../web-ml/)` entry.
  - [ ] The `HUMAN.md` item exists, and its link resolves (checked by T7).
- **Verification:** `bun run format:check`
- **Progress:** [ ] Not started

### T7 — Add the Markdown link and anchor guard

- **Depends on:** T2, T3, T4, T5, T6
- **Risk:** needs care — must be deterministic across checkouts
- **Likely files:** `tests/spec-links.test.ts`, `specification/testing.md`
- **Must not touch:** `scripts/markdown.ts`, `scripts/check-content.ts` — the content pipeline keeps its own slugger
- **Implementation:**
  - Implement the test exactly as specified under Interfaces and behaviour.
  - Add one bullet to `specification/testing.md` §Unit and Component Testing, after the "Non-component units" bullet. It names the test, its file set and exclusions, and says that it runs in `bun run check`.
  - If the test finds a broken link beyond the six fixed in T4, check where it is. If it is in a file this plan already edits, fix it within the same task. Otherwise escalate rather than widening scope.
- **Acceptance criteria:**
  - [ ] `bun test tests/spec-links.test.ts` passes on the plan branch.
  - [ ] Every unit case listed under Interfaces and behaviour passes.
  - [ ] Temporarily reverting one T4 fix locally makes the test fail with that file, line and `missing anchor`. Restore the fix and record the check in the log.
  - [ ] Links to `../../web-ml/…` from `specification/HUMAN.md` are skipped, both in this worktree and in the primary checkout.
- **Verification:** `bun test tests/spec-links.test.ts`, `bun run check`
- **Progress:** [ ] Not started

### T8 — Record the deferred audit items in the backlog

- **Depends on:** T1
- **Risk:** routine
- **Likely files:** `specification/plans/BACKLOG.md`
- **Must not touch:** `specification/plans/README.md` — the backlog has no index row
- **Implementation:** run one `bun run plans:records backlog-add --key <key> --summary '<summary>' --source <source> …` per row below, then `bun run plans:records backlog-list` to confirm. Summaries are single lines. Byte figures are from the 2026-11-30 audit at `688c727`.

  | Key                                | Summary                                                                                                                                                                                                                                                                                                                                                                                                          | Sources                                                                                                                                                                                             |
  | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `plans-index-archive-split`        | Owner agent-workflow. Move the 35 archived rows of the plans index (20,785 of 32,819 bytes) into an archive index. This needs `validate_plan.py` orphan-row and `review_gate.py` changes. Interim: shorten the widest archived Authors cell to cut padding.                                                                                                                                                      | `specification/plans/README.md`                                                                                                                                                                     |
  | `visual-design-register-split`     | Move the visual-design §5 deviation registers (about 32 KB of 60,185 bytes: §5.3 17,508, §5.1 7,738, §5.2 7,130) to an on-demand file. Keep anchors and each row's WCAG rationale, and test that every A11Y ID is referenced from the visual-parity map or the a11y findings.                                                                                                                                    | `specification/visual-design.md#5-deviation-registers`                                                                                                                                              |
  | `spec-source-copy-pointers`        | Replace specification copies of source with pointers, about 25–30 KB in all. The copies are state-and-storage §3 (9,012 bytes), app-state §3.1, data-ingestion §3–4 (3,475), visual-design §2 token values, COMPONENTS §1 pins, ARCHITECTURE Delivery and Caching (6,161), and the card.md §5.4 (3,391) and button.md §5.3 (2,392) CSS. Component Public API tables stay normative unless COMPONENTS §3 changes. | `specification/state-and-storage.md#3-persisted-schema`, `specification/app-state-and-navigation.md#31-types`, `specification/data-ingestion.md#3-data-structures`, `specification/ARCHITECTURE.md` |
  | `prose-to-test-gates`              | Turn enumerable prose rules into tests and shrink the prose to the rule, its reason and the test ID. Candidates: the mockup meta triplet, Lit practices lint, the component import-graph rule, event naming, `:host`/`[hidden]`/reduced-motion CSS checks, story and CEM coverage, AC and NAV-E2E ID coverage, TSDoc completeness, and fenced TypeScript names.                                                  | `specification/COMPONENTS.md#4-lit-practices-and-component-documentation`, `specification/visual-design.md#11-draft-mockups`                                                                        |
  | `todo-human-reconciliation`        | Reconcile HUMAN.md with TODO.md (review-codebase F1). Archive the 20 of 48 resolved TODO entries, keeping their IDs as anchors, and the 14 of 18 resolved known gaps in the specification index.                                                                                                                                                                                                                 | `specification/TODO.md`, `specification/HUMAN.md`, `specification/README.md`                                                                                                                        |
  | `maintainer-runbook-moves`         | Move one-off maintainer runbooks out of the normative set: `publication-history.md` (20,984 bytes), and the root README V1 opening procedure and its restated `scripts/` listing.                                                                                                                                                                                                                                | `specification/publication-history.md`, `README.md`                                                                                                                                                 |
  | `agents-md-trim`                   | Trim about 6 KB of the 12,068-byte AGENTS.md. Move the pending-intake procedure to create-plan, replace the skill restatements with a table and move rare commands to an on-demand doc. Keep a short Git summary. The shared wording is owned by the agent-workflow consumer template.                                                                                                                           | `AGENTS.md`                                                                                                                                                                                         |
  | `comprehensive-help-history-split` | Run `plans:records history-split` on comprehensive-help-documentation (66,940 of 209,382 bytes of history), on its plan branch or after that branch lands. It was excluded from spec-context-quick-wins because `plan/comprehensive-help-documentation` was live.                                                                                                                                                | `specification/plans/comprehensive-help-documentation.md`                                                                                                                                           |
  | `security-supported-versions`      | SECURITY.md's supported-versions table lists the shipped beta in the unsupported row (review-codebase F5).                                                                                                                                                                                                                                                                                                       | `SECURITY.md`                                                                                                                                                                                       |

- **Acceptance criteria:**
  - [ ] `backlog-list` prints all nine keys as deferred.
  - [ ] `BACKLOG.md` starts with the format-1 header and was written only by the tool, apart from formatter padding.
- **Verification:** `bun run plans:check`
- **Progress:** [ ] Not started

## Verification and definition of done

- [ ] All task acceptance criteria met.
- [ ] Relevant verification commands from `AGENTS.md` pass with no new failures: `bun run check`, `bun run lint`, `bun run format:check`, `bun run plans:check`.
- [ ] Type-check, lint, and build checks pass; the staged-file hook and landing gate enforce formatting.
- [ ] Accessibility (WCAG 2.2 AA), privacy/security, and contract-compatibility checks completed where applicable: N/A for UI; the `.gemini` grant narrows access.
- [ ] Every item under _Specification changes_ is ticked, and specifications match the implemented code.
- [ ] No unintended changes outside the tasks' likely files.

## Risks and open questions

- **Blocking:** None
- **Non-blocking:**
  - `history-split` may refuse either plan, which is an acceptable outcome (T2 logs it). Owner: implementer.
  - **Live branch conflicts:** `plan/workflow-records-adoption` (unlanded since 2026-11-25) also creates `BACKLOG.md` and edits `HUMAN.md`. `plan/beta-release-and-ci-cd` and `plan/comprehensive-help-documentation` carry older copies of `state-and-storage.md`, `app-state-and-navigation.md`, `visual-design.md` and `HUMAN.md`. Whoever lands those branches merges against this plan's edits; `BACKLOG.md` merges as a union of tool-rendered rows. Owner: each branch's landing session.
  - The guard makes any future broken relative link in the checked set fail `bun run check` and CI. This is intended. Links into sibling repositories stay unchecked. Owner: plan authors.
  - Antigravity's single-file grant syntax is unverified; see the `HUMAN.md` item from T6. Owner: maintainer.
  - The sandbox may block `bun run git:land main` and `git:sync` on `.claude/settings.json`. Land with `--worktree` from the primary checkout as the maintainer. Owner: maintainer.
  - **Decision checklist:**
    - Specifications: as listed under Specification changes.
    - Public APIs: none; one new unit test with no exports.
    - Evidence: the T7 unit cases and the live run over the repository; T2 is fingerprint-checked by the tool; T3 has byte and grep checks.
    - Likely files and Must not touch: per task.
    - Sources: the audit report, the scout findings and the line reads cited in Codebase context.
    - `specification/decision-checklist.md`: N/A, absent.

## Escalations

None.

## Review fixes

None.
