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
import { BASE_LOCALE, LOCALES } from '../../config/locales';
import { i18n } from '../../i18n';
import { HELP_ROUTES, isHelpPath } from '../../router/help-routes';
import { RESERVED_CONTENT } from '../../router/reserved-content';
import { $route, closeReserved, getReservedOverlaySequence } from '../../router/router';
import type { ContentIndex, HelpEntry, PageEntry } from '../../types/content';
import type { ReservedPath } from '../../types/routes';
import './app-content-dialog';

const messages = i18n('app-content-modal', {
	about: 'About',
	privacy: 'Privacy',
	help: 'Help',
	helpFallback: 'Help',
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

/** Connected reserved-route loader; native presentation and dismissal belong to its child. */
@customElement('app-content-modal')
export class AppContentModal extends LitElement {
	private readonly route = new StoreController(this, $route);
	private readonly translations = new StoreController(this, messages);
	@state() private accessor status: 'idle' | 'loading' | 'loaded' | 'not-found' | 'error' =
		'idle';
	@state() private accessor entry: PageEntry | HelpEntry | undefined = undefined;
	@state() private accessor body: DocumentFragment | undefined = undefined;
	private activePath: ReservedPath | undefined = undefined;
	private abortController: AbortController | undefined = undefined;
	private requestSeq = 0;
	private helpIndex: ContentIndex<'help'> | undefined;
	private pendingHelpTitle: string | undefined;
	private dialogKey = 0;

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
		this.requestSeq++;
	}

	override willUpdate(): void {
		const route = this.route.value;
		// Each overlay has one dialog, with topic changes rendered inside it.
		if (route.kind === 'reserved') this.dialogKey = getReservedOverlaySequence();
		if (route.kind === 'reserved' && route.path !== this.activePath) {
			this.pendingHelpTitle = this.helpIndex?.entries.find(
				(entry) => entry.path === route.path
			)?.title;
			this.status = 'loading';
			this.entry = undefined;
			this.body = undefined;
		}
	}

	override updated(): void {
		if (!this.isConnected) return;
		const route = this.route.value;
		if (route.kind === 'reserved') {
			if (this.activePath !== route.path) this.startLoad(route.path);
		} else if (this.activePath !== undefined) {
			this.abortController?.abort();
			this.abortController = undefined;
			this.activePath = undefined;
			this.requestSeq++;
		}
	}

	private startLoad(path: ReservedPath): void {
		this.abortController?.abort();
		const controller = new AbortController();
		this.abortController = controller;
		this.activePath = path;
		const seq = ++this.requestSeq;
		const requestIsCurrent = () =>
			!controller.signal.aborted && seq === this.requestSeq && this.activePath === path;
		const options = { locale: BASE_LOCALE, signal: controller.signal };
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
		const fallbackHeading = {
			'/about': t.about,
			'/privacy': t.privacy,
			[HELP_ROUTES.hub]: t.help,
			[HELP_ROUTES.selectFeatures]: t.selectFeaturesHelp,
			[HELP_ROUTES.configureModel]: t.configureModelHelp,
			[HELP_ROUTES.trainingSetup]: t.trainingSetupHelp
		} as Readonly<Partial<Record<ReservedPath, string>>>;
		const heading = ready
			? this.entry!.title
			: notFound
				? t.notFoundHeading
				: path
					? (this.pendingHelpTitle ?? fallbackHeading[path] ?? t.helpFallback)
					: '';
		// Keep the dialog connected when it closes so native focus can return to its invoker.
		return keyed(
			this.dialogKey,
			html`<app-content-dialog
				.open=${path !== undefined}
				.topic=${path ?? ''}
				.heading=${heading}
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
				.labels=${{
					close: t.close,
					loadError: t.loadError,
					notFound: t.notFound,
					notFoundAction: t.notFoundAction
				}}
				@app-content-dialog-close=${this.handleDialogClose}></app-content-dialog>`
		);
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-content-modal': AppContentModal;
	}
}
