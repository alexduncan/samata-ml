# Spec: Reserved Content Modal and Dialog

**Status:** implemented — behaviour and shared shell appearance; Help prose and navigation styling remain draft-only pending human promotion. · Tiers: **Connected component** and **Presentational component** · Criterion prefix: `CDLG`

## 1. Summary

`app-content-modal` loads safe reserved-route content and owns router intent. `app-content-dialog` presents that fragment in a named native dialog without stores, loading services or route decisions.

## 2. Decision and rationale

The loader/controller stays connected; the independently documented presentational dialog accepts typed labels and safe nodes. Native close synchronisation distinguishes user intent from history/property updates. A generic dialog framework or presentational i18n subscription is unnecessary.

## 3. Public API (closed)

Connected tag `app-content-modal`, class `AppContentModal`, source `src/features/shell/app-content-modal.ts`: tag only, no other API.

Presentational tag `app-content-dialog`, class `AppContentDialog`, source `src/features/shell/app-content-dialog.ts`:

| Property         | Type/default                                                                | Attribute        |
| ---------------- | --------------------------------------------------------------------------- | ---------------- |
| `open`           | boolean, false                                                              | `open`           |
| `heading`        | string, empty                                                               | `heading`        |
| `contentLang`    | string, empty                                                               | `content-lang`   |
| `contentDir`     | `'' \| 'ltr' \| 'rtl'`, empty                                               | `content-dir`    |
| `content`        | `DocumentFragment \| null`, null                                            | Property only    |
| `status`         | `'loading' \| 'ready' \| 'not-found' \| 'error'`, loading                   | `status`         |
| `notFoundHref`   | string, empty. Optional recovery link in `not-found`.                       | `not-found-href` |
| `topic`          | string, empty. Opaque identifier of the displayed topic.                    | `topic`          |
| `labels`         | `ContentDialogLabels`                                                       | Property only    |
| `helpNavigation` | `ContentDialogHelpNavigation \| null`, null. Breadcrumbs and Back for Help. | Property only    |
| `anchorRequest`  | `ContentDialogAnchorRequest \| null`, null. One heading activation.         | Property only    |

All scalar properties are unreflected. CEM lists all eleven fields. `ContentDialogLabels` has four string fields with standalone defaults.

| Label            | Default                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| `close`          | Close                                                                                          |
| `loadError`      | This content could not be loaded. Check your connection, then close this dialog and try again. |
| `notFound`       | We could not find this Help topic. The link may be out of date.                                |
| `notFoundAction` | Browse all Help topics                                                                         |

`ContentDialogHelpNavigation` supplies a translated `label`, an ordered list of `{ href: HelpPath; title: string }` crumbs, and a translated `backLabel` or null. `ContentDialogAnchorRequest` supplies the exact decoded heading `id` and a request `sequence`. The owner scopes each request to the current overlay and route.

`ContentDialogCloseDetail` and `ContentDialogBackDetail` are both `Record<string, never>`. Both events use `bubbles: false` and `composed: false`.

- `app-content-dialog-close: CustomEvent<ContentDialogCloseDetail>` dispatches once for the Close button, Escape or a backdrop click. Property and route changes suppress this user intent.
- `app-content-dialog-back: CustomEvent<ContentDialogBackDetail>` dispatches on the native Back button. The owner chooses and opens the previous Help topic within the same overlay.

CEM derives the fields and events from these contracts and excludes private members. The components expose no slots, public methods, parts or CSS properties.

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
	.helpNavigation=${helpNavigation}
	.anchorRequest=${anchorRequest}
	@app-content-dialog-back=${handleTopicBack}
	@app-content-dialog-close=${handleDismiss}></app-content-dialog>`;
```

Pass the sanitised `DocumentFragment` from the loader. The child renders cloned nodes, including readiness transitions with the same source. The heading and body receive language and direction only while ready. Loading sets `aria-busy` on the body. A load failure renders one alert while Close remains usable. The `not-found` state renders the supplied message and a native link when `notFoundHref` is present.

The owner reconciles the native dialog on first render and open-property changes. Updates to loading or content preserve the current native state. Counted suppression consumes queued closes caused by property changes or disconnection, including immediate reopening.

The connected parent loads the current locale Help index and uses `loadHelpEntry` for Help. About and Privacy use `loadContentEntry('pages', …)`. It guards loading by `AbortController`, request sequence and path. Only a complete current entry and sanitised fragment become ready. A loaded index without the requested Help entry returns `NOT_LISTED` and produces `not-found` with `HELP_ROUTES.hub` as the recovery link. Index, fragment and network failures use `error`.

The owner follows canonical `parentPath` entries from the active topic to the Help hub and supplies the crumbs from root to current. A missing, invalid or repeated parent omits the chain. The hub omits the trivial chain. The owner records the previous path and title on each Help topic transition within one overlay. Back consumes only a successful return to the last visit and is available during loading, delivery error and topic-not-found. Same-topic anchors and route republication create no visit. A new overlay, exit from Help, disconnection or reload clears the trail.

Each new reserved overlay creates one child. Changing from one reserved destination to another keeps that child and changes `topic`. Leaving the route keeps the child connected until native close can restore invoker focus. User dismissal calls `closeReserved` once for the corresponding active path. History-driven close leaves navigation with the router.

The model builder resolves Model Description for chooser cards and numbered results before opening the same Help overlay. A validated index selects the exact model article, then its mapped family when the model is unlisted. If both are unlisted the canonical model path shows Help's recovery state. A failed index lookup stays on the initiating screen with a delivery alert and permits reactivation. A listed fragment load failure uses the modal error state. Displaced route, selection or run owners cannot open Help or announce an error.

Each reserved history entry pushed by this document records its document owner. Close and Escape go Back after Forward revisits as well as the initial opening. Direct, reloaded or ownerless entries replace to the validated underlay. The overlay keeps the wizard source entry and binding, and preserves the underlying form and scroll. The router can acknowledge a pending wizard under Help and recover the binding on return to that exact source.

## 5. Visual specification

The structure follows `specification/mockups/00-2_content-modal.html`. The child uses the shared `dialog.modal` layout, a sticky `.modal-header` with a wrapping h2 and a non-shrinking icon control, and `.modal-content` for loaded content and status. The breadcrumb list and shared Back button appear at the start of the body and wrap on narrow screens. Help prose uses the existing figures, callouts, disclosures, lists, settings tables and UI label styles. The connected host keeps its display-contents and hidden rules. Help prose and navigation appearance remain in the draft mockup.

The shared dialog header translates its title to named h2 (SEM-04), and the native icon button uses SEM-08 decorative SVG. Paired draft/app screenshots document structure/shared styling only, not finished prose parity.

## 6. Accessibility

Native `aria-labelledby` references the h2. Close has the translated accessible name, a decorative non-focusable SVG and the shared 40px target and 24px glyph. Native Escape and backdrop dismissal follow the shared [dialog contract](dialog.md) and return focus to the invoker.

A topic change within an open dialog resets `scrollTop` on the dialog and `.modal-content` and focuses the h2 with `preventScroll`. The heading has `tabindex="-1"` and uses the shared 2px focus ring when focus is visible. A new overlay uses the native `showModal()` focus behaviour. The `not-found` message has no alert role or `aria-busy`.

The breadcrumb landmark contains an ordered list and marks its non-link current entry with `aria-current="page"`. Back moves focus to the article title after the topic changes. Following an unmodified local anchor or an explicit router anchor request finds an exact H2–H6 ID in the ready cloned Help article. The scroller is the dialog. It uses the sticky-header clearance, then focuses the body heading with `tabindex="-1"` and `preventScroll`. A missing target uses the article title. A matching request is handled once and can wait through loading. Superseded, closed or failed requests cannot move focus in another article.

Manual review checks state announcements, breadcrumb and Back labels, topic-change and invoker focus, browser zoom, RTL and display settings. Axe covers ready Help prose, Help navigation and the not-found state with the shared WCAG tags.

## 7. Internationalisation

The connected dictionary owns fallback titles, Close, load-error text, the not-found heading, message and link label, **Help breadcrumbs**, and **Back to {title}**. The Help index supplies the breadcrumb titles and the target title during loading when already cached. Otherwise the wizard routes use **What are features?**, **What do these settings mean?** and **Training Setup**, and other Help topics use **Help**. The ready h2 uses the author's title. The child receives translated labels and uses content metadata for the ready language and direction.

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
| CEM-AC-1   | The generated eleven-field and two-event contract excludes private members and drives the Docs controls.       |
| HNAV-5     | Canonical breadcrumb ancestry, visit-order Back, heading and invoker focus, and trail reset on reload.         |
| HNAV-6     | Local and routed Help anchor focus stays in the dialog through reload, narrow RTL and superseded loads.        |
| HNAV-7     | Native Help navigation passes scoped axe and emits a separate typed Back event.                                |

CDLG tests run in `tests/content-dialog.e2e.ts` across all three engines. `tests/content.e2e.ts` covers loading and navigation plus the production Help index, links, figures and table. FOCUS-AC-2 in `tests/app-shell.e2e.ts` verifies invoker focus after Back and after Escape closes a Forward-reopened modal. `tests/custom-elements-manifest.test.ts` checks the CEM artifact. `tests/a11y.e2e.ts` covers the ready reserved dialog and the exemplar Help routes, including not-found and 320px reflow with a disclosure open.

## 9. Stories

`src/features/shell/app-content-dialog.stories.ts` supplies Loading, Ready, Error, LongHeading, RTL, LongRtlContent, NotFound, NotFoundLongText, HelpProse, HelpProseRTL, HelpRoot, HelpLoading, HelpError, HelpNotFound and HelpAnchored under `Shell/Content Dialog`. The Help stories demonstrate breadcrumb ancestry, empty navigation, Back during loading and recovery, and a focused heading. Generated CEM supplies the property and event controls. The connected owner is exercised in browser journeys.

## 10. Files

Both shell component files, the co-located content-dialog story, `src/styles/help-prose.styles.ts`, `tests/content-dialog.e2e.ts`, `tests/custom-elements-manifest.test.ts`, `tests/content.e2e.ts`, `tests/app-shell.e2e.ts`, `tests/a11y.e2e.ts` and `custom-elements-manifest.config.mjs`.

## 11. Non-goals

Generic dialog abstractions, raw HTML input, source-fragment mutation, persistence of Help navigation, feature-dialog migration and new prose design are out of scope.

## 12. Open questions

No unresolved behaviour/API questions. Human styling/promotion of the prose draft remains non-blocking appearance work in HUMAN.md.
