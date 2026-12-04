import { params } from '@nanostores/i18n';
import { StoreController } from '@nanostores/lit';
import { css, html, LitElement } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import {
	ContentLoadError,
	loadContentEntry,
	loadContentIndex,
	loadHelpEntry
} from '../../common/content/content-loader';
import { isCanonicalHelpPath } from '../../common/content/fragment-policy';
import { BASE_LOCALE, LOCALES, type Locale } from '../../config/locales';
import { $locale, i18n } from '../../i18n';
import { HELP_ROUTES, isHelpPath } from '../../router/help-routes';
import { RESERVED_CONTENT } from '../../router/reserved-content';
import {
	$helpAnchorRequest,
	$route,
	closeReserved,
	getReservedOverlaySequence,
	openReserved
} from '../../router/router';
import type { ContentIndex, HelpEntry, PageEntry } from '../../types/content';
import type { HelpPath, ReservedPath } from '../../types/routes';
import type { ContentDialogHelpNavigation } from './app-content-dialog';
import './app-content-dialog';

const messages = i18n('app-content-modal', {
	about: 'About',
	privacy: 'Privacy',
	help: 'Help',
	helpFallback: 'Help',
	helpBreadcrumbs: 'Help breadcrumbs',
	helpBack: params('Back to {title}'),
	selectFeaturesHelp: 'What are features?',
	configureModelHelp: 'What do these settings mean?',
	trainingSetupHelp: 'Training Setup',
	notFoundHeading: 'Help topic not found',
	notFound: 'We could not find this Help topic. The link may be out of date.',
	notFoundAction: 'Browse all Help topics',
	close: 'Close',
	loadError:
		'This content could not be loaded. Check your connection, then close this dialog and try again.'
});

interface HelpVisit {
	path: HelpPath;
	title: string;
}

function helpBreadcrumbs(entry: HelpEntry, index?: ContentIndex<'help'>) {
	if (!index || entry.path === HELP_ROUTES.hub) return [];
	const entries = new Map(index.entries.map((item) => [item.path, item]));
	const visited = new Set<string>();
	const ancestors: ContentDialogHelpNavigation['breadcrumbs'][number][] = [];
	let path: string | null = entry.path;
	while (path !== null) {
		if (!isCanonicalHelpPath(path) || visited.has(path)) return [];
		visited.add(path);
		const item = entries.get(path);
		if (!item) return [];
		ancestors.push({ href: path, title: item.title });
		if (path === HELP_ROUTES.hub) return item.parentPath === null ? ancestors.reverse() : [];
		path = item.parentPath;
	}
	return [];
}

/** Connected reserved-route loader; native presentation and dismissal belong to its child. */
@customElement('app-content-modal')
export class AppContentModal extends LitElement {
	private readonly route = new StoreController(this, $route);
	private readonly anchor = new StoreController(this, $helpAnchorRequest);
	private readonly locale = new StoreController(this, $locale);
	private readonly translations = new StoreController(this, messages);
	@state() private accessor status: 'idle' | 'loading' | 'loaded' | 'not-found' | 'error' =
		'idle';
	@state() private accessor entry: PageEntry | HelpEntry | undefined = undefined;
	@state() private accessor body: DocumentFragment | undefined = undefined;
	private activePath: ReservedPath | undefined = undefined;
	private activeLocale: Locale | undefined;
	private abortController: AbortController | undefined = undefined;
	private requestSeq = 0;
	private helpIndex: ContentIndex<'help'> | undefined;
	private pendingHelpTitle: string | undefined;
	private renderedTitle = '';
	private dialogKey = 0;
	private readonly helpTrail: HelpVisit[] = [];
	private backTarget?: HelpVisit;
	private helpNavigation: ContentDialogHelpNavigation | null = null;

	static override readonly styles = css`
		:host {
			display: contents;
		}
		:host([hidden]) {
			display: none;
		}
	`;

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		this.abortController?.abort();
		this.abortController = undefined;
		this.activePath = undefined;
		this.clearHelpTrail();
		this.requestSeq++;
	}

	override willUpdate(): void {
		const route = this.route.value;
		const path = route.kind === 'reserved' ? route.path : undefined;
		const help = path !== undefined && isCanonicalHelpPath(path);
		const locale = help ? this.locale.value : BASE_LOCALE;
		const key = path ? getReservedOverlaySequence() : this.dialogKey;
		const newOverlay = this.dialogKey !== key;
		const previousPath = this.activePath;
		this.dialogKey = key;
		if (this.helpIndex?.locale !== locale) this.helpIndex = undefined;

		if (newOverlay || !help || !previousPath || !isCanonicalHelpPath(previousPath)) {
			this.clearHelpTrail();
		} else if (path !== previousPath) {
			const target = this.helpTrail.at(-1);
			if (target && this.backTarget === target && target.path === path) {
				this.helpTrail.pop();
			} else {
				this.helpTrail.push({
					path: previousPath,
					title:
						this.helpIndex?.entries.find((entry) => entry.path === previousPath)
							?.title ??
						(this.renderedTitle || this.translations.value.helpFallback)
				});
			}
			this.backTarget = undefined;
		}

		if (path && (newOverlay || path !== previousPath || locale !== this.activeLocale)) {
			this.activePath = undefined;
			this.pendingHelpTitle = this.helpIndex?.entries.find(
				(entry) => entry.path === path
			)?.title;
			this.status = 'loading';
			this.entry = undefined;
			this.body = undefined;
		}
		this.renderedTitle = this.titleFor(path);
		const t = this.translations.value;
		const previous = this.helpTrail.at(-1);
		this.helpNavigation = help
			? {
					label: t.helpBreadcrumbs,
					breadcrumbs:
						this.entry && 'path' in this.entry
							? helpBreadcrumbs(this.entry, this.helpIndex)
							: [],
					backLabel: previous ? t.helpBack({ title: previous.title }) : null
				}
			: null;
	}

	override updated(): void {
		if (!this.isConnected) return;
		const route = this.route.value;
		if (route.kind === 'reserved') {
			if (this.activePath !== route.path) {
				this.startLoad(
					route.path,
					isHelpPath(route.path) ? this.locale.value : BASE_LOCALE
				);
			}
		} else if (this.activePath !== undefined) {
			this.abortController?.abort();
			this.abortController = undefined;
			this.activePath = undefined;
			this.requestSeq++;
		}
	}

	private startLoad(path: ReservedPath, locale: Locale): void {
		this.abortController?.abort();
		const controller = new AbortController();
		this.abortController = controller;
		this.activePath = path;
		this.activeLocale = locale;
		const seq = ++this.requestSeq;
		const requestIsCurrent = () =>
			!controller.signal.aborted && seq === this.requestSeq && this.activePath === path;
		const options = { locale, signal: controller.signal };
		const load = isHelpPath(path)
			? loadContentIndex('help', options).then((index) => {
					if (requestIsCurrent()) this.helpIndex = index;
					return loadHelpEntry(path, options);
				})
			: loadContentEntry('pages', RESERVED_CONTENT[path], options);
		void load
			.then(({ entry, content }) => {
				if (!requestIsCurrent()) return;
				this.entry = entry;
				this.body = content;
				this.status = 'loaded';
			})
			.catch((error: unknown) => {
				if (!requestIsCurrent()) return;
				this.entry = undefined;
				this.body = undefined;
				this.status =
					error instanceof ContentLoadError && error.code === 'NOT_LISTED'
						? 'not-found'
						: 'error';
			});
	}

	private handleDialogClose(): void {
		const route = this.route.value;
		if (route.kind === 'reserved' && route.path === this.activePath) closeReserved();
	}

	private clearHelpTrail(): void {
		this.helpTrail.length = 0;
		this.backTarget = undefined;
	}

	private handleDialogBack(): void {
		const target = this.helpTrail.at(-1);
		const before = $route.get();
		if (!target || before.kind !== 'reserved' || !isCanonicalHelpPath(before.path)) return;
		this.backTarget = target;
		openReserved(target.path);
		const after = $route.get();
		if (after === before || after.kind !== 'reserved' || after.path !== target.path)
			this.backTarget = undefined;
	}

	private titleFor(path?: ReservedPath): string {
		if (!path) return '';
		const t = this.translations.value;
		if (this.entry?.title) return this.entry.title;
		if (this.status === 'not-found' && path === this.activePath) return t.notFoundHeading;
		const fallbackHeading = {
			'/about': t.about,
			'/privacy': t.privacy,
			[HELP_ROUTES.hub]: t.help,
			[HELP_ROUTES.selectFeatures]: t.selectFeaturesHelp,
			[HELP_ROUTES.configureModel]: t.configureModelHelp,
			[HELP_ROUTES.trainingSetup]: t.trainingSetupHelp
		} as Readonly<Partial<Record<ReservedPath, string>>>;
		return this.pendingHelpTitle ?? fallbackHeading[path] ?? t.helpFallback;
	}

	override render() {
		const route = this.route.value;
		const path = route.kind === 'reserved' ? route.path : undefined;
		const t = this.translations.value;
		const samePath = path !== undefined && path === this.activePath;
		const ready =
			samePath &&
			this.status === 'loaded' &&
			this.entry !== undefined &&
			this.body !== undefined;
		const notFound = samePath && this.status === 'not-found';
		const anchor = this.anchor.value;
		// Keep the dialog connected when it closes so native focus can return to its invoker.
		return keyed(
			this.dialogKey,
			html`<app-content-dialog
				.open=${path !== undefined}
				.topic=${path ?? ''}
				.heading=${this.renderedTitle}
				.status=${ready
					? 'ready'
					: notFound
						? 'not-found'
						: samePath && this.status === 'error'
							? 'error'
							: 'loading'}
				.notFoundHref=${notFound ? HELP_ROUTES.hub : ''}
				.content=${ready ? this.body! : null}
				.contentLang=${ready ? this.entry!.lang : ''}
				.contentDir=${ready ? LOCALES[this.entry!.lang].dir : ''}
				.helpNavigation=${this.helpNavigation}
				.anchorRequest=${anchor?.path === path && anchor?.overlaySequence === this.dialogKey
					? anchor
					: null}
				.labels=${{
					close: t.close,
					loadError: t.loadError,
					notFound: t.notFound,
					notFoundAction: t.notFoundAction
				}}
				@app-content-dialog-back=${this.handleDialogBack}
				@app-content-dialog-close=${this.handleDialogClose}></app-content-dialog>`
		);
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-content-modal': AppContentModal;
	}
}
