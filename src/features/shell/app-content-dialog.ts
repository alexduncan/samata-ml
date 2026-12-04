import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { parseHelpArticleAnchorHref } from '../../common/content/fragment-policy';
import { observeDialogHeader } from '../../common/dom/dialog-header';
import { installBackdropDismiss } from '../../common/dom/dialog-backdrop';
import { buttonStyles } from '../../styles/button.styles';
import { dialogStyles } from '../../styles/dialog.styles';
import { helpProseStyles } from '../../styles/help-prose.styles';
import type { HelpPath } from '../../types/routes';

/** Consumer-supplied labels for content navigation and loading outcomes. */
export interface ContentDialogLabels {
	/** Accessible name of the close button. */
	close: string;
	/** Message for a failed content request. */
	loadError: string;
	/** Message for an unlisted Help topic. */
	notFound: string;
	/** Link text for the Help hub recovery action. */
	notFoundAction: string;
}

/** Empty user-dismissal detail; route decisions belong to the connected parent. */
export type ContentDialogCloseDetail = Record<string, never>;

/** Empty in-modal Back detail; the owner chooses and opens the previous topic. */
export type ContentDialogBackDetail = Record<string, never>;

/** Navigation content supplied by the Help overlay owner. */
export interface ContentDialogHelpNavigation {
	/** Accessible name of the breadcrumb landmark. */
	readonly label: string;
	/** Ordered topic ancestry, including the current article last. */
	readonly breadcrumbs: readonly { readonly href: HelpPath; readonly title: string }[];
	/** Translated name of the Back button, or null when there is no previous visit. */
	readonly backLabel: string | null;
}

/** A one-shot heading activation scoped to this dialog by its owner. */
export interface ContentDialogAnchorRequest {
	/** Exact decoded ID of the heading in the supplied content. */
	readonly id: string;
	/** Identifier distinguishing repeated activations of the same heading. */
	readonly sequence: number;
}

/**
 * Presentational native dialog for a safe, already-sanitised content fragment.
 *
 * @fires app-content-dialog-close - The user dismissed the dialog.
 * @fires app-content-dialog-back - The user requested the previous Help topic.
 */
@customElement('app-content-dialog')
export class AppContentDialog extends LitElement {
	/** Controls native modal opening; property-driven closing emits no user intent. */
	@property({ type: Boolean }) accessor open = false;
	/** Visible h2 naming the native dialog. */
	@property({ type: String }) accessor heading = '';
	/** Content language, applied to the heading and body only while ready. */
	@property({ type: String, attribute: 'content-lang' }) accessor contentLang = '';
	/** Content direction, applied only while ready; empty inherits the document direction. */
	@property({ type: String, attribute: 'content-dir' }) accessor contentDir: 'ltr' | 'rtl' | '' =
		'';
	/** Safe loader output; cloned before rendering so the supplied fragment stays intact. */
	@property({ attribute: false }) accessor content: DocumentFragment | null = null;
	/** Content presentation state, independent of native open state. */
	@property({ type: String }) accessor status: 'loading' | 'ready' | 'not-found' | 'error' =
		'loading';
	/** Optional recovery link shown when the Help topic is unlisted. */
	@property({ type: String, attribute: 'not-found-href' }) accessor notFoundHref = '';
	/** Identifier of the topic displayed by an open overlay. */
	@property({ type: String }) accessor topic = '';
	/** Help-only navigation; null omits the Back button and breadcrumb landmark. */
	@property({ attribute: false }) accessor helpNavigation: ContentDialogHelpNavigation | null =
		null;
	/** Explicit article heading activation to apply after its fragment renders. */
	@property({ attribute: false }) accessor anchorRequest: ContentDialogAnchorRequest | null =
		null;
	/** Translations with explicit English defaults for standalone consumers. */
	@property({ attribute: false }) accessor labels: ContentDialogLabels = {
		close: 'Close',
		loadError:
			'This content could not be loaded. Check your connection, then close this dialog and try again.',
		notFound: 'We could not find this Help topic. The link may be out of date.',
		notFoundAction: 'Browse all Help topics'
	};

	/** @internal */
	private contentNodes: Node[] = [];
	/** @internal */
	private synchronisedCloses = 0;
	/** @internal */
	private hasSynchronisedOpen = false;
	/** @internal */
	private stopHeaderObservation?: () => void;
	/** @internal */
	private stopBackdropDismiss?: () => void;
	/** @internal */
	private anchorFrame = 0;
	/** @internal */
	private consumedAnchorSequence?: number;
	/** @internal */
	private get dialogElement(): HTMLDialogElement | null {
		return this.renderRoot?.querySelector('dialog') ?? null;
	}

	static override readonly styles = [
		dialogStyles,
		helpProseStyles,
		buttonStyles,
		css`
			:host {
				display: contents;
			}
			:host([hidden]) {
				display: none;
			}
			#content-dialog-title:focus-visible {
				outline: 2px solid var(--focus-ring);
				outline-offset: 2px;
			}
		`
	];

	override connectedCallback(): void {
		super.connectedCallback();
		if (this.hasUpdated) this.synchroniseOpen();
	}

	override disconnectedCallback(): void {
		cancelAnimationFrame(this.anchorFrame);
		this.anchorFrame = 0;
		this.stopHeaderObservation?.();
		this.stopBackdropDismiss?.();
		if (this.dialogElement?.open) {
			this.synchronisedCloses++;
			this.dialogElement.close();
		}
		super.disconnectedCallback();
	}

	override willUpdate(changed: PropertyValues<this>): void {
		if (changed.has('content') || changed.has('status')) {
			this.contentNodes =
				this.status === 'ready' && this.content
					? Array.from(this.content.cloneNode(true).childNodes)
					: [];
		}
	}

	override updated(changed: PropertyValues<this>): void {
		const dialog = this.dialogElement;
		const wasOpen = dialog?.open;
		if (!this.hasSynchronisedOpen || changed.has('open')) {
			this.hasSynchronisedOpen = true;
			this.synchroniseOpen();
		}
		if (wasOpen && dialog.open && changed.has('topic')) {
			this.focusArticleTitle(dialog);
		}
		this.scheduleAnchorRequest(changed);
	}

	/** @internal */
	private focusArticleTitle(dialog: HTMLDialogElement): void {
		dialog.scrollTop = 0;
		const body = this.renderRoot.querySelector<HTMLElement>('.modal-content');
		if (body) body.scrollTop = 0;
		this.renderRoot.querySelector<HTMLElement>('#content-dialog-title')?.focus({
			preventScroll: true
		});
	}

	/** @internal */
	private scheduleAnchorRequest(changed: PropertyValues<this>): void {
		if (
			!changed.has('anchorRequest') &&
			!changed.has('content') &&
			!changed.has('open') &&
			!changed.has('topic') &&
			!changed.has('status')
		)
			return;
		cancelAnimationFrame(this.anchorFrame);
		this.anchorFrame = 0;

		const request = this.anchorRequest;
		if (!this.hasPendingAnchor(request)) return;
		// Let the sticky-header observer update its clearance for the rendered article title.
		this.anchorFrame = requestAnimationFrame(() => {
			this.anchorFrame = requestAnimationFrame(() => {
				this.anchorFrame = 0;
				if (!this.hasPendingAnchor(request)) return;
				this.consumedAnchorSequence = request.sequence;
				const dialog = this.dialogElement;
				if (dialog && !this.focusBodyHeading(request.id, dialog))
					this.focusArticleTitle(dialog);
			});
		});
	}

	/** @internal */
	private hasPendingAnchor(
		request: ContentDialogAnchorRequest | null
	): request is ContentDialogAnchorRequest {
		return (
			request !== null &&
			request.sequence === this.anchorRequest?.sequence &&
			request.sequence !== this.consumedAnchorSequence &&
			this.isConnected &&
			this.open &&
			this.dialogElement?.open === true &&
			this.helpNavigation !== null &&
			this.status === 'ready'
		);
	}

	/** @internal */
	private focusBodyHeading(id: string, dialog: HTMLDialogElement): boolean {
		const headings = this.renderRoot.querySelectorAll<HTMLElement>(
			'.help-article :is(h2, h3, h4, h5, h6)[id]'
		);
		const heading = Array.from(headings).find((candidate) => candidate.id === id);
		if (!heading) return false;
		const padding = Number.parseFloat(getComputedStyle(dialog).scrollPaddingBlockStart) || 0;
		dialog.scrollTop +=
			heading.getBoundingClientRect().top -
			dialog.getBoundingClientRect().top -
			dialog.clientTop -
			padding;
		heading.tabIndex = -1;
		heading.focus({ preventScroll: true });
		return true;
	}

	/** @internal */
	private handleHelpArticleClick(event: MouseEvent): void {
		if (
			event.defaultPrevented ||
			event.button !== 0 ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey
		)
			return;
		const link = event.target instanceof Element ? event.target.closest('a') : null;
		const target = link?.getAttribute('target');
		if (!link || link.hasAttribute('download') || (target && target !== '_self')) return;
		const anchor = parseHelpArticleAnchorHref(link.getAttribute('href') ?? '');
		const dialog = this.dialogElement;
		if (!anchor || anchor.path !== null || !dialog?.open) return;
		event.preventDefault();
		if (this.anchorRequest) this.consumedAnchorSequence = this.anchorRequest.sequence;
		cancelAnimationFrame(this.anchorFrame);
		this.anchorFrame = 0;
		if (!this.focusBodyHeading(anchor.id, dialog)) this.focusArticleTitle(dialog);
	}

	/** @internal */
	private handleBackButton(): void {
		this.dispatchEvent(
			new CustomEvent<ContentDialogBackDetail>('app-content-dialog-back', {
				detail: {},
				bubbles: false,
				composed: false
			})
		);
	}

	/** @internal */
	private renderHelpNavigation() {
		const navigation = this.helpNavigation;
		if (!navigation || (!navigation.breadcrumbs.length && !navigation.backLabel))
			return nothing;
		const current = navigation.breadcrumbs.at(-1);
		return html`<div class="help-navigation">
			${current
				? html`<nav aria-label=${navigation.label}>
						<ol>
							${repeat(
								navigation.breadcrumbs,
								({ href }) => href,
								(crumb) =>
									html` <li>
										${crumb.href === current.href
											? html`<span aria-current="page"
													><bdi>${crumb.title}</bdi></span
												>`
											: html`<a href=${crumb.href}
													><bdi>${crumb.title}</bdi></a
												>`}
									</li>`
							)}
						</ol>
					</nav>`
				: nothing}
			${navigation.backLabel
				? html`<button type="button" class="btn" @click=${this.handleBackButton}>
						${navigation.backLabel}
					</button>`
				: nothing}
		</div>`;
	}

	/** @internal */
	private synchroniseOpen(): void {
		const dialog = this.dialogElement;
		if (!this.isConnected || !dialog) return;
		if (this.open && !dialog.open) {
			this.stopHeaderObservation?.();
			dialog.showModal();
			this.stopHeaderObservation = observeDialogHeader(dialog);
			this.stopBackdropDismiss?.();
			this.stopBackdropDismiss = installBackdropDismiss(dialog);
		} else if (!this.open && dialog.open) {
			this.synchronisedCloses++;
			dialog.close();
		}
	}

	/** @internal */
	private handleCloseButton(): void {
		this.dialogElement?.close();
	}

	/** @internal */
	private handleNativeClose(): void {
		if (this.synchronisedCloses > 0) {
			this.synchronisedCloses--;
			return;
		}
		if (!this.isConnected) return;
		this.dispatchEvent(
			new CustomEvent<ContentDialogCloseDetail>('app-content-dialog-close', {
				detail: {},
				bubbles: false,
				composed: false
			})
		);
	}

	override render() {
		const lang = this.status === 'ready' ? this.contentLang || nothing : nothing;
		const dir = this.status === 'ready' ? this.contentDir || nothing : nothing;
		return html`
			<dialog
				class="modal"
				closedby="any"
				aria-labelledby="content-dialog-title"
				@close=${this.handleNativeClose}>
				<header class="modal-header">
					<h2 id="content-dialog-title" tabindex="-1" lang=${lang} dir=${dir}>
						${this.heading}
					</h2>
					<button
						type="button"
						autofocus
						class="btn-icon"
						aria-label=${this.labels.close}
						@click=${this.handleCloseButton}>
						<svg
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="1.5"
							aria-hidden="true"
							focusable="false">
							<line x1="18" y1="6" x2="6" y2="18"></line>
							<line x1="6" y1="6" x2="18" y2="18"></line>
						</svg>
					</button>
				</header>
				<div
					class="modal-content"
					lang=${lang}
					dir=${dir}
					aria-busy=${this.status === 'not-found'
						? nothing
						: this.status === 'loading'
							? 'true'
							: 'false'}>
					${this.renderHelpNavigation()}
					${this.status === 'error'
						? html`<p role="alert">${this.labels.loadError}</p>`
						: this.status === 'not-found'
							? html`<p>${this.labels.notFound}</p>
									${this.notFoundHref
										? html`<p>
												<a href=${this.notFoundHref}
													>${this.labels.notFoundAction}</a
												>
											</p>`
										: nothing}`
							: this.status === 'ready'
								? this.helpNavigation
									? html`<div
											class="help-article"
											@click=${this.handleHelpArticleClick}>
											${this.contentNodes}
										</div>`
									: this.contentNodes
								: nothing}
				</div>
			</dialog>
		`;
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-content-dialog': AppContentDialog;
	}
}
