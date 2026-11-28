# Decision checklist

Evaluate every item when planning or verifying a change. Record the answer under the plan's _Specification changes_, or write `N/A — {reason}`.

- [ ] **Help impact.** Does the change add, rename or remove a user-visible control, label, step, model or option? Run `bun run audit:docs --since main` and list the affected Help articles under Specification changes, or write `N/A — {reason}`.
- [ ] **Help links.** Help links come from `HELP_ROUTES` or the Help index, never a literal.

See [help-documentation.md](help-documentation.md) for the standard and its maintenance triggers.
