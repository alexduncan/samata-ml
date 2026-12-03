# samata-ml — agent guide

Browser app (Lit 3, strict TypeScript, Nanostores, IndexedDB, Web Workers) for training machine learning models locally, for education. All training and model computation is executed by the `web-ml` release installed from the versioned tarball in `vendor/web-ml/`; see Repository boundary.

## Repository boundary

- **This repository is a user interface.** It guides non-technical users through training models on CSV files in the browser. It owns UI, state, storage, content, data ingestion and display formatting.
- **Upstream:** `../web-ml` owns all model training, evaluation, metrics, cross-validation, preprocessing for models (splitting, imputation, encoding, scaling) and statistical diagnostics. Never implement these here, not even as a temporary shim.
- **Primary web-ml checkout:** `/Users/alex/Sites/web-ml/web-ml`. Use this registered absolute path from every Samata checkout, including nested worktrees. Verify it is the first entry in `git worktree list --porcelain` and holds `refs/heads/main`. Check the tracked receiver README at `specification/requests/README.md` for the v2 intake marker. Confirm the rooted ignore rule matches the actual pending basename and that the inbox path has no symlinked components below the primary root. Report a blocker if any check fails.
- **When web-ml lacks a capability:** `/create-plan` describes the general library capability in one UTF-8 Markdown request using `$HOME/.agents/skills/create-plan/assets/upstream-request.md`. With the receiver's `<!-- request-intake-format: 2 -->` marker active, start the body with the title followed by `<!-- request-body-format: 2 -->` as the first nonblank line and label each outcome `- **Q1:**`, `- **Q2:**`, and so on. Use a create-only write to `specification/requests/.pending/<YYYY-MM-DD>-<slug>.md` in the registered primary checkout. Report the final request body path under `specification/requests/` and link the permanent decision at `specification/requests/receipts/<basename>` from the consumer plan, which stays limited to integration. Leave existing bodies in their original format.
- **samata-ml requirements do not define web-ml.** web-ml may generalise or decline a request. Adapt to the public API it ships.

## Upstream Library Specs

- **Model catalogue:** For the installed release, check `node_modules/web-ml/specification/public-api/model-specifications/{schema.json,index.json,models/*.json}`.
- **Contract authority:** Use JSON for initial lookup, then the release's public declarations at `node_modules/web-ml/dist/index.d.ts` and their required public declaration dependencies, plus its public prose under `node_modules/web-ml/specification/public-api/`. Check each asset individually. Public TypeScript declarations and Markdown govern compatibility. Report conflicts and insufficient evidence as unresolved.
- **Upstream changes:** For unreleased work, consult `../web-ml/index.ts`, `../web-ml/dist/index.d.ts` and `../web-ml/specification/public-api/`. Report provenance and version differences before comparing with the installed release.
- **Cross-repo scout boundary:** only `codebase-scout` may inspect those upstream public assets. Deny rules override allow rules through symlinks. Never inspect upstream Zig, `specification/internals/**`, private implementation, or installed private equivalents. The producer may perform the intake checks and create one pending request as described in Repository boundary. Report denied reads as unavailable.

## Workflow & Domain Skills

Lifecycle skills and `codebase-scout` live globally via `agent-workflow` (`~/.agents/skills/` and `~/.claude/agents/codebase-scout.md`); project-specific domain skills are symlinked into `.agents/skills/` (git-excluded via `.git/info/exclude`):

- **Discovery (`codebase-scout`):** Delegate source-tree exploration and upstream `web-ml` contract checks before planning or verifying.
- **Ad hoc audit (`/review-codebase`):** Reports findings by default; `--emit-stubs` permits only new stubs and index rows. Routing: `$HOME/.agents/skills/review-codebase/SKILL.md` §Routing Profile. The four lifecycle operations below expand, review, implement and close plans.
- **Planning (`/create-plan`):** Reads specs, enforces ambiguity gating, writes `specification/plans/<slug>.md`. Never edits product code.
- **Plan Review (`/verify-plan`):** Independent adversarial audit (`ready-for-review` -> `ready`) via `codebase-scout`.
- **Implementation (`/implement`):** Executes `ready` plans strictly without unrequested refactoring, running only `Verification Commands` below.
- **Closure Audit (`/verify-implementation`):** Audits diffs against the plan and transitions `implemented` -> `archived`.
- **Lit work (`lit-architecture-planner` & `lit-component-implementer`):** When a plan or task touches Lit components, reactive controllers, store bindings, component styles, or component tests, planners use `lit-architecture-planner` and implementers use `lit-component-implementer`. Rules live in [`specification/COMPONENTS.md`](specification/COMPONENTS.md).
- **Dataset curation (`add-dataset`):** Use when onboarding tabular classification datasets into `content/datasets/{id}/` (including `datasheet.md` compilation during `bun run build`).
- **Web platform (`modern-web-guidance`):** Use before implementing unfamiliar browser platform APIs.
- **No plan:** Only trivial fixes (typo, one-file bug fix, no public API, dependency, schema, or architecture change).

## Verification Commands

Bun only: never npm, yarn, pnpm, or `npx` (use `bunx`).

- `bun run check` — Typecheck + unit tests (`tsc --noEmit && bun test`). Run before reporting a task complete.
- `bun test <path>` — Run one test file.
- `bun run typecheck` — TypeScript check (`tsc --noEmit`; or `bunx tsgo --noEmit` where configured).
- `bun run lint` — TSDoc check across `src/` and `scripts/` (`scripts/lint-tsdoc.ts`).
- `bun run build` — Production build (bundles app + validates sample datasets + compiles `datasheet.md` to HTML for `<dialog>` presentation).
- `bun run content:check` — Validate authored pages, model descriptions, glossary and datasheets. The pre-commit hook uses `bun run content:check --staged` to validate the candidate commit after formatting.
- `bun run docs:lock --agent '<Agent (model)>' <help-path…>` — Format authored Help, validate it and record its current content and facts hashes. Use `bun run docs:lock --add-pending <key…>` to record explicit pending coverage.
- `bun run docs:accept --reviewer '<Agent (model)>' <help-path…>` — Accept an independent review when the article and facts hashes are current.
- `bun run audit:docs` — Check Help writing rules, coverage and review locks. Use `--json` for a structured report, `--since <git-ref>` for impact, `--facts <model-id>[.<option>]` for source facts or `--require-reviewed` to enforce independent review.
- `bun run version:release prerelease --dry-run` — Preview the next SemVer version and changelog section without modifying files.
- `bun run deploy:dry-run` — Run the production build and validate the Cloudflare Workers bundle without deploying.
- `bun run format` and `bun run format:check` — Whole-repository formatting for maintainer, CI and baseline work.
- `bun run test:e2e [file]` — Playwright end-to-end tests (including `tests/visual-parity.e2e.ts` and `tests/a11y.e2e.ts`); servers use this checkout's ports from `scripts/ports.ts`; a result from another checkout's server is not evidence.
- `bun run test:e2e:blocking [--project=<browser>]` — Run blocking functional E2E. With `SAMATA_ADVISORY_CHECKS=error`, also run the applicable dedicated visual-parity and accessibility suites.
- `bun run test:e2e:advisory` — Run dedicated visual-parity and accessibility suites in Chromium.
- `bun run server` · `bun run mockups` · `bun run audit:mockups [paths]`.
- `bun run storybook` · `bun run storybook:build` · `bun run storybook:manifest` · `bun run test:stories`.
- `bun run --silent now` — Current UTC timestamp for plan metadata.
- **Plan gates:** Use `bun run plans:check`, `bun run plans:review`, `bun run plans:task`, and `bun run plans:close`; branches: `bun run git:sync`, `bun run git:land`, `bun run git:status`, `bun run git:release`. Evaluate `specification/decision-checklist.md` when present.

One-time adoption steps (package scripts, `plans:baseline`) are in `agent-workflow/docs/consumer-adoption.md`.

## Git workflow

Follow the shared rules in `agent-workflow/AGENTS.md` § Git workflow (summarised here):

- One session, one worktree, one session branch. Never `git switch` to `main` or `plan/<slug>` in a session worktree; the primary checkout stays on `main`.
- Target `main` for specification-only work and `plan/<slug>` for everything belonging to a plan once that branch exists (`implement` creates it with `bun run git:sync plan/<slug> --create`).
- `bun run git:sync <target>` at the start (it gives a detached worktree its own session branch); commit your own paths explicitly (never `git add -A`, `.` or `-u`) with `{slug} plan|review|T{n}|R{n}|closure: …`, `docs: …`, `fix: …` or `chore: …` subjects; `bun run git:land <target>` after each commit the next session needs and before ending. On `BLOCKED`, stop and report.
- The tracked `.githooks/pre-commit` formats staged files, and `bun run git:land` checks changed files before landing.
- Landing non-specification work on `main` needs maintainer approval (`bun run git:land main --maintainer-approved`). `review-codebase` never changes Git state.
- Never reset, clean, stash or overwrite others' changes, rewrite shared branches, add remotes or push.

## Map

`src/` app code · `css/` styles · `content/` Markdown pages & datasets · `public/` static assets · `scripts/` build and dev servers · `tests/` tests · `vendor/web-ml/` vendored release and checksum · `specification/` specs ([`specification/README.md`](specification/README.md)) · `specification/plans/` plans · `specification/notes/` inbox · `specification/HUMAN.md` human queue · `specification/mockups/` flat mockup HTML (`<meta name="status" content="draft|ready|implemented" />`), `style.css`, human-owned `mockups.css`, and `css/*.css`.

## Rules

- **Beta test severity:** Functional E2E, Storybook interactions and static token and CSP checks block CI. Inline automated WCAG findings warn in Chromium and dedicated visual-parity and WCAG suites run in a non-blocking Chromium job. Set `SAMATA_ADVISORY_CHECKS=error` locally or as the same-named GitHub repository variable to restore strict Storybook and E2E enforcement, including the dedicated suites in the blocking E2E matrix.

- **Visual fidelity:** Ready and implemented mockups in `specification/mockups/` define appearance; follow [`specification/visual-design.md`](specification/visual-design.md), use only tokens from `css/root.css` with no fallbacks, record visual deviations, and run parity/token tests (`bun test tests/style-tokens.test.ts`) for UI changes.
- **Missing mockups don't block:** Write an unstyled semantic-HTML draft directly in `specification/mockups/` with `<meta name="name">`, `<meta name="description">`, and `<meta name="status" content="draft" />` (wrapping each multi-state fragment in `<!-- {State} -->` / `<!-- This will display when ... -->` / `<!-- / {State} -->` comments per `visual-design` §1.1) and add it to `specification/HUMAN.md`.
- **Human queue:** Keep [`specification/HUMAN.md`](specification/HUMAN.md) current whenever work leaves the human a decision, approval, or draft to style.
- **Specs stay current:** Keep `specification/` synced in the final task/audit and verify status alignment with `specification/README.md`.
- **Help documentation:** `specification/help-documentation.md` defines Help quality and its gates. Use the generated blocks for model facts. Writers record article changes with `bun run docs:lock`. An independent reviewer records review with `bun run docs:accept`. `bun run audit:docs --require-reviewed` gates corpus closure and web-ml upgrades.
- **Don't edit:** the upstream checkout beyond the single new pending request allowed in Repository boundary, `node_modules/`, `specification/mockups/` files with `status="ready"` or `status="implemented"` (or `mockups.css`), or `bun.lock` except via `bun add`/`bun remove` when planned. Agents may create or edit `specification/mockups/*.html` only when `<meta name="status" content="draft" />` (or when explicitly authorised by a plan).
- **Git:** Follow [Git workflow](#git-workflow): commit your own changes before ending a session; never push.
- **Style:** British English in prose, docs, and UI strings. Prettier: tabs, single quotes, width 100. Exported TypeScript requires TSDoc ([`specification/standards-and-documentation.md`](specification/standards-and-documentation.md)).
- **Web platform:** Baseline Widely Available; WCAG 2.2 AA (`COMPONENTS.md` §1, §7).
- **Reporting:** State exact commands run and real results; explicitly state anything not verified.
