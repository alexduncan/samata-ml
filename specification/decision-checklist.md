# Decision checklist

Evaluate every item when planning or verifying a change. Record the answer under the plan's _Specification changes_, or write `N/A — {reason}`.

- [ ] **User-visible behaviour.** Show the exact before and after for each user-visible change and cite the user request or explicit approval that authorises it. During plan review, compare each change with that source and flag any additional change for approval before implementation. If an existing browser assertion is expected to change, record its old and new expectations and verify that the same source justifies the difference.
- [ ] **Help impact.** Does the change add, rename or remove a user-visible control, label, step, model or option? Run `bun run audit:docs --since main` and list the affected Help articles under Specification changes, or write `N/A — {reason}`.
- [ ] **Help links.** Help links come from `HELP_ROUTES` or the Help index, never a literal.

See [help-documentation.md](help-documentation.md) for the standard and its maintenance triggers.
