# Spec: Reserved Content Modal and Dialog

**Status:** implemented — behaviour and shared shell appearance; prose styling remains draft-only pending human promotion. · Tiers: **Connected component** and **Presentational component** · Criterion prefix: `CDLG`

## 1. Summary

`app-content-modal` loads safe reserved-route content and owns router intent. `app-content-dialog` presents that fragment in a named native dialog without stores, loading services or route decisions.

## 2. Decision and rationale

The loader/controller stays connected; the independently documented presentational dialog accepts typed labels and safe nodes. Native close synchronisation distinguishes user intent from history/property updates. A generic dialog framework or presentational i18n subscription is unnecessary.

## 3. Public API (closed)

Connected tag `app-content-modal`, class `AppContentModal`, source `src/features/shell/app-content-modal.ts`: tag only, no other API.

Presentational tag `app-content-dialog`, class `AppContentDialog`, source `src/features/shell/app-content-dialog.ts`:

| Property       | Type/default                                              | Attribute        |
| -------------- | --------------------------------------------------------- | ---------------- |
| `open`         | boolean, false                                            | `open`           |
| `heading`      | string, empty                                             | `heading`        |
| `contentLang`  | string, empty                                             | `content-lang`   |
| `contentDir`   | `'' \| 'ltr' \| 'rtl'`, empty                             | `content-dir`    |
| `content`      | `DocumentFragment \| null`, null                          | Property only    |
| `status`       | `'loading' \| 'ready' \| 'not-found' \| 'error'`, loading | `status`         |
| `notFoundHref` | string, empty. Optional recovery link in `not-found`.     | `not-found-href` |
| `topic`        | string, empty. Opaque identifier of the displayed topic.  | `topic`          |
| `labels`       | `ContentDialogLabels`                                     | Property only    |

All scalar properties are unreflected. CEM lists all nine fields. `ContentDialogLabels` has four string fields with standalone defaults.

| Label            | Default                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| `close`          | Close                                                                                          |
| `loadError`      | This content could not be loaded. Check your connection, then close this dialog and try again. |
| `notFound`       | We could not find this Help topic. The link may be out of date.                                |
| `notFoundAction` | Browse all Help topics                                                                         |

`ContentDialogCloseDetail = Record<string, never>` is the exported empty detail type.

The only event is `app-content-dialog-close: CustomEvent<ContentDialogCloseDetail>`. The native close event causes one dispatch on the host for the close button, Escape or a backdrop click. The event uses `bubbles: false` and `composed: false`. Property and route changes suppress user intent. Apart from the named class and two contract types, there are no slots, public methods, parts, CSS properties or other exports. CEM is derived from this contract and excludes private members.

## 4. Usage

The shell mounts `<app-content-modal></app-content-modal>`. A direct presentational consumer binds safe properties:

```ts
html`<app-content-dialog
	.open=${open}
	.topic=${topic}
	.heading=${title}
	.status=${'ready'}
	.content=${safeFragment}
	.contentLang=${lang}
	.contentDir=${dir}
	.labels=${translatedLabels}
	@app-content-dialog-close=${handleDismiss}></app-content-dialog>`;
```

Pass the sanitised `DocumentFragment` from the loader. The child renders cloned nodes, including readiness transitions with the same source. The heading and body receive language and direction only while ready. Loading sets `aria-busy` on the body. A load failure renders one alert while Close remains usable. The `not-found` state renders the supplied message and a native link when `notFoundHref` is present.

The owner reconciles the native dialog on first render and open-property changes. Updates to loading or content preserve the current native state. Counted suppression consumes queued closes caused by property changes or disconnection, including immediate reopening.

The connected parent loads Help through `loadHelpEntry` and About or Privacy through `loadContentEntry('pages', …)`. It guards loading by `AbortController`, request sequence and path. Only a complete current entry and sanitised fragment become ready. A loaded index without the requested Help entry returns `NOT_LISTED` and produces `not-found` with `HELP_ROUTES.hub` as the recovery link. Index, fragment and network failures use `error`.

Each new reserved overlay creates one child. Changing from one reserved destination to another keeps that child and changes `topic`. Leaving the route keeps the child connected until native close can restore invoker focus. User dismissal calls `closeReserved` once for the corresponding active path. History-driven close leaves navigation with the router.

The model builder resolves Model Description for chooser cards and numbered results before opening the same Help overlay. A validated index selects the exact model article, then its mapped family when the model is unlisted. If both are unlisted the canonical model path shows Help's recovery state. A failed index lookup stays on the initiating screen with a delivery alert and permits reactivation. A listed fragment load failure uses the modal error state. Displaced route, selection or run owners cannot open Help or announce an error.

Each reserved history entry pushed by this document records its document owner. Close and Escape go Back after Forward revisits as well as the initial opening. Direct, reloaded or ownerless entries replace to the validated underlay. The overlay keeps the wizard source entry and binding, and preserves the underlying form and scroll. The router can acknowledge a pending wizard under Help and recover the binding on return to that exact source.

## 5. Visual specification

The structure follows `specification/mockups/00-2_content-modal.html`. The child uses the shared `dialog.modal` layout, a sticky `.modal-header` with a wrapping h2 and a non-shrinking icon control, and `.modal-content` for loaded content and status. It adopts `helpProseStyles` after `dialogStyles` to style Help figures, callouts, disclosures, lists, settings tables and UI labels. Tables wrap at narrow widths. The connected host keeps its display-contents and hidden rules. Prose appearance remains in the draft mockup.

The shared dialog header translates its title to named h2 (SEM-04), and the native icon button uses SEM-08 decorative SVG. Paired draft/app screenshots document structure/shared styling only, not finished prose parity.

## 6. Accessibility

Native `aria-labelledby` references the h2. Close has the translated accessible name, a decorative non-focusable SVG and the shared 40px target and 24px glyph. Native Escape and backdrop dismissal follow the shared [dialog contract](dialog.md) and return focus to the invoker.

A topic change within an open dialog resets `scrollTop` on the dialog and `.modal-content` and focuses the h2 with `preventScroll`. The heading has `tabindex="-1"` and uses the shared 2px focus ring when focus is visible. A new overlay uses the native `showModal()` focus behaviour. The `not-found` message has no alert role or `aria-busy`.

Manual review checks each state name, topic-change and invoker focus, native zoom, RTL and display settings. Axe covers ready Help prose and the not-found state with the shared WCAG tags.

## 7. Internationalisation

The connected dictionary owns fallback titles, Close, load-error text and the not-found heading, message and link label. The Help index supplies a target title during loading when it is already cached. Otherwise the wizard routes use **What are features?**, **What do these settings mean?** and **Training Setup**, and other Help topics use **Help**. The ready h2 uses the author's title. The child receives `ContentDialogLabels` and uses content metadata for the ready language and direction.

## 8. Acceptance criteria

| ID         | Criterion                                                                                                      |
| ---------- | -------------------------------------------------------------------------------------------------------------- |
| CDLG-AC-1  | Button emits exactly one typed non-bubbling/non-composed intent; subsequent loading update does not reopen.    |
| CDLG-AC-2  | Native Esc emits once and returns keyboard invoker focus.                                                      |
| CDLG-AC-3  | Named h2/control/decorative SVG, unreflected properties, strict axe and draft structure.                       |
| CDLG-AC-4  | Language/direction are ready-only; loading has aria-busy.                                                      |
| CDLG-AC-5  | Same source fragment survives repeated readiness/render transitions intact.                                    |
| CDLG-AC-6  | Error has one consumer-labelled alert and retains supplied control text.                                       |
| CDLG-AC-7  | Property close/immediate reopen suppress queued native user intent.                                            |
| CDLG-AC-8  | A newer reserved route survives queued Back closure; no stale content/navigation echo.                         |
| CDLG-AC-9  | An unlisted Help topic displays its recovery link without an alert. The link opens the hub in the same dialog. |
| CDLG-AC-10 | In-modal Help links retain the overlay and exact wizard underlay, reset scroll and focus the new heading.      |
| CEM-AC-1   | The generated nine-field and event contract excludes private members and drives the Docs controls.             |

CDLG tests run in `tests/content-dialog.e2e.ts` across all three engines. `tests/content.e2e.ts` covers loading and navigation plus the production Help index, links, figures and table. FOCUS-AC-2 in `tests/app-shell.e2e.ts` verifies invoker focus after Back and after Escape closes a Forward-reopened modal. `tests/custom-elements-manifest.test.ts` checks the CEM artifact. `tests/a11y.e2e.ts` covers the ready reserved dialog and the exemplar Help routes, including not-found and 320px reflow with a disclosure open.

## 9. Stories

`src/features/shell/app-content-dialog.stories.ts` supplies Loading, Ready, Error, LongHeading, RTL, NotFound, NotFoundLongText, HelpProse and HelpProseRTL under `Shell/Content Dialog`. Ready uses a sanitised prose and table fixture. HelpProse demonstrates the figure, concept callout, disclosure, links, facts table and UI label in both directions. Generated CEM supplies the property and event controls. The connected owner is exercised in browser journeys.

## 10. Files

Both shell component files, the co-located content-dialog story, `src/styles/help-prose.styles.ts`, `tests/content-dialog.e2e.ts`, `tests/custom-elements-manifest.test.ts`, `tests/content.e2e.ts`, `tests/app-shell.e2e.ts`, `tests/a11y.e2e.ts` and `custom-elements-manifest.config.mjs`.

## 11. Non-goals

No generic dialog abstraction, raw HTML input, source-fragment mutation, loader/sanitiser changes, extra routing/persistence, feature-dialog migration or new prose design.

## 12. Open questions

No unresolved behaviour/API questions. Human styling/promotion of the prose draft remains non-blocking appearance work in HUMAN.md.
