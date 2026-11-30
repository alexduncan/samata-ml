# Community health adoption

**Status:** stub | **Updated:** 2026-11-30T10:14:26Z
**Authors:** Claude Code (claude-opus-5-5) | **Created:** 2026-11-30T10:14:26Z
**Verified by:** — | **Verified:** — | **Verification:** pending
**Verified hash:** —
**Implementation verified by:** — | **Implementation verified:** —

## Goal

**Current behaviour:**

- **Licence:** `samata-ml` has no committed licence, and `package.json` has no `license` field. An untracked Apache-2.0 `LICENSE.md` exists in the primary checkout.
- **Community files:** it has `SECURITY.md` and `CHANGELOG.md`, but no `CONTRIBUTING.md`, code of conduct link, pull request template, issue templates or fork registry.
- **Principles:** its twelve principles are in `specification/VISION.md`.
- **Remote:** it is the only repository with a GitHub remote, under a personal account.

**Target behaviour:** `samata-ml` has a committed licence and a matching `package.json` `license` field. It adopts the shared templates from `agent-workflow` `community-health-templates.md`:

- A `.github/PULL_REQUEST_TEMPLATE.md` whose "Principles affected" field cites the governance constitution, or `specification/VISION.md` until the constitution exists.
- Issue templates.
- A new `CONTRIBUTING.md` that covers setup, the AI-contribution policy, the code of conduct and the DCO.
- `FORKS.md`, which invites institutions to configure rather than fork and to declare a fork's intention.
- Contributor credit in each `CHANGELOG.md` release entry.

**Why:** Restructure Phase 1 needs a lawful basis for reuse and a clear contribution path before the public beta ([beta-release-and-ci-cd.md](beta-release-and-ci-cd.md)) or any repository transfer.

## Scope

**In scope (when expanded to `draft`)**

- `LICENSE.md`, `package.json` `license`, `CONTRIBUTING.md`, `.github/PULL_REQUEST_TEMPLATE.md`, `.github/ISSUE_TEMPLATE/`, `FORKS.md`, the `CHANGELOG.md` credit convention, and README links to each.
- A licence statement for `content/` (learning content) if it differs from the code licence.

**Out of scope**

- Dataset licences, which [sample-datasets.md](../sample-datasets.md) already records per source.
- CI enforcement, CODEOWNERS, rulesets and the repository transfer (restructure Phase 2).
- Deployment profiles and the trademark policy (restructure Phase 3).

## Risks and open questions

- **Blocking:** Restructure Phase 0 decisions are outstanding. The university IP answer must confirm the maintainer may license this dissertation work openly, and the maintainer must confirm the licence. The untracked `LICENSE.md` suggests Apache-2.0. Decide also whether `content/` uses CC BY 4.0. Do not commit the untracked file until then.
- **Blocking:** Expand after `agent-workflow` `community-health-templates.md` is implemented, and adopt its templates as published.
- **Non-blocking:** The beta release plan should not publish a hosted beta before the licence lands. Record that dependency there when it is next revised.
