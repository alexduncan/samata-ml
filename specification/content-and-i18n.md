# Content & Internationalisation (i18n)

**Status:** partial — the Markdown content pipeline and base-locale UI i18n (`src/i18n.ts` with `$locale` and `$format`) are implemented. Language switcher UI, runtime persistence and additional locales beyond `en` remain target.

## Localisation Store

- Supported locales (`LOCALES` mapping BCP 47 codes to `{ dir: 'ltr' | 'rtl' }`) and `BASE_LOCALE` (`'en'`) are declared in `src/config/locales.ts`.
- The base UI i18n instance is implemented in `src/i18n.ts`:
  - Exports the existing writable `$locale` atom initialised to `BASE_LOCALE` (`'en'`); no new setter or persistence contract.
  - Exports `$format`, the library formatter store for localised numbers, dates, times and lists, and the shared `i18n` instance for base-locale component dictionaries.
  - Connected views consume `$format` for display formatting; presentational components receive pre-translated strings via typed `labels` property dictionaries with explicit default fallbacks.
- Language switcher UI, locale persistence across reload, and translation catalogs for additional locales beyond `en` remain target.
- Connected shell elements own their dictionaries: sidebar navigation/summaries/status, welcome copy/action, and reserved-route fallback titles/close/error. They subscribe through `StoreController`. Sidebar plural messages compose `params(count(...))`, receiving formatted parameters first and the raw numeric count second, so grouped display numbers never choose plural forms. `app-content-dialog` owns no subscriptions and receives typed `ContentDialogLabels`; loaded article titles retain consumer text. The cards retain only their explicitly documented i18n exception.
- `$locale` drives the document's `lang` and `dir`. The shipped supported locale remains English; RTL story fixtures exercise layout without adding a locale or language switcher.

## Static Content

Run `bun run content:check` to validate authored Markdown and co-located Help figures with the build compiler. The development server runs the same checks on save. The pre-commit hook validates staged content and its dependencies after formatting. CI requires the check before E2E and deployment.

- **Help domain.** Help articles live at `content/{locale}/help/**/{slug}.md`. A directory's `index.md` serves the directory route. `HELP_ROUTES` defines the required base-locale hub and workflow articles. The [route table](app-state-and-navigation.md#3-route-table) describes how other published Help paths open in the same modal.
- **Help authoring and review.** Help uses strict front matter for each archetype. Directives generate browse lists, concept callouts and model facts from their authoritative sources, and provide disclosures and UI labels. Author SVG figures beside the article with non-empty alternative text. The compiler checks the SVGs before and after optimisation. Separately, `bun run audit:docs` checks editorial rules and reports review status. Writers use `bun run docs:lock` to record article, figure and facts hashes in `content/help-docs.lock.json`. An independent reviewer records the review with `bun run docs:accept`. [Help documentation](help-documentation.md) defines the archetypes, directives, palette and gates.
- **Technical definitions.** Help & Guide owns general data and modelling definitions. Select Features explains useful signals, the target and leakage through an Iris example. Configure Model explains settings. Training Setup defines strategies and partitions and gives their benefits and drawbacks in a table. The Metrics hub and its existing tile articles keep their published paths. Understanding Results and Comparing Models generate their respective terminology lists from `RESULT_TERM_COPY` with `::terms[single]` and `::terms[comparison]`. Use `<abbr title>` for actual abbreviations with the expansion alone in the title. Provide accessible visible wording nearby or in Help. The Markdown pipeline validates authored articles.
- **Source layout.** The `pages`, `models` and `glossary` domains use flat `content/{locale}/{domain}/{id}.md` files with lowercase kebab-case IDs. `en` is the complete base locale. Translations in other supported locales are optional. Locale-neutral sample dataset directories (`descriptor.ts`, `datasheet.md` and either bundled `data.csv` or a remote source) live in `content/datasets/{id}/`. See [sample-datasets.md](sample-datasets.md).
- **Validation and fallback.** Every locale directory under `content/` other than `datasets` must appear in `LOCALES`. A translation must have a matching base-locale ID or Help path. At build time, every supported locale receives a complete per-domain index. Missing translations fall back to the base-locale fragment URL and record `lang: BASE_LOCALE`.
- **Front matter:** Parsed strictly per domain:
  - Common optional fields: `title` (string), `description` (string).
  - `pages`: optional `updated` (`YYYY-MM-DD` string).
  - `models`: optional `order` (integer; defaults to `1000`).
  - `glossary`: optional `related` (array of base-locale glossary `id` strings; allowed in the base locale only).
  - `help`: required `docType`, `title` and `description`, with optional `order` and archetype-specific fields defined in [Help documentation](help-documentation.md#3-archetypes).
  - Unknown keys or invalid field values fail the build.
- **Markdown and fragment rules:**
  - A single leading `# H1` is stripped from the fragment. It supplies the title when omitted in a flat domain and must match the front-matter title in Help. Additional `# H1` headings, headings at depth > 6, raw HTML, unsafe link schemes and unknown tags or attributes fail the build. Help also rejects skipped heading levels.
  - Subheadings (`h2`–`h6`) receive Unicode-safe kebab-case slug `id`s (with duplicate suffixes `-2`, `-3`, …). Level-2 and level-3 headings are extracted into each entry's `headings` list.
  - Links may use `http:` and `https:` URLs (with `target="_blank"` and `rel="noopener noreferrer"`), `mailto:` with a non-empty destination and no whitespace, and same-fragment `#heading` anchors in flat domains. The only root-absolute destinations are `/about`, `/privacy`, `/help` and `/help/` followed by one to four lowercase kebab-case segments, with no trailing slash, whitespace or query. Help fragments also accept `#heading` and canonical Help path links with a heading fragment as specified in [Help documentation §6](help-documentation.md#6-markdown-and-directives). The compiler checks all rendered H2–H6 IDs in each effective locale after base-locale fallback. The emitted index still lists only H2 and H3 headings. The Help loader enables this anchor policy when sanitising Help fragments.
  - Images in flat domains use root-absolute URLs that resolve to an existing file under the asset root, with non-empty `alt` text. Help uses standalone `./{slug}.svg` images beside the article. Optional Markdown image titles become figure captions.
  - Both the build compiler (`scripts/markdown.ts`) and runtime sanitiser (`src/common/content/sanitise-fragment.ts`) enforce the allow-list in `src/common/content/fragment-policy.ts`.
- **Build output.** `scripts/build-content.ts` writes wrapper-free HTML fragments and one `{ version: 1, locale, domain, entries }` index per locale and domain under `{outDir}/content/{locale}/{domain}/`. Help preserves its nested source paths and emits optimised SVGs. Entry URLs carry a 12-digit hexadecimal version hash. Generated files stay in the output directory.
- **Loading and rendering.** `src/common/content/content-loader.ts` provides `loadContentIndex(domain, opts?)`, `loadContentEntry(domain, id, opts?)` for flat domains, and `loadHelpEntry(path, opts?)` for Help. They default to `BASE_LOCALE`, accept an `AbortSignal` and cache indexes per locale and domain. Consumers sanitise fetched fragments into a `DocumentFragment` and render its nodes directly with `entry.lang` and `LOCALES[entry.lang].dir`.

### Model Descriptions and Dialog Fallback

The model description modal (`app-model-description-dialog`) retrieves articles using `loadContentEntry('models', modelId)`:

- **Authored prose:** When an article exists (e.g. `content/en/models/logistic-regression.md`), the sanitized `DocumentFragment` renders with recorded `lang` and `dir` attributes.
- **Missing prose fallback:** When prose is not yet authored for a model, `loadContentEntry` throws `ContentLoadError` with code `NOT_FOUND`. The dialog sets its status to `missing`, displaying the library JSON plain-text description alongside a clear notice (_"Detailed description is not yet available for this model."_). It does not block the workflow or claim unauthored prose exists.
- **Network errors:** Transport failures set status to `error`, showing an alert message and an accessible "Retry" action. Closing or cancelling the dialog returns focus cleanly to the invoking element.
