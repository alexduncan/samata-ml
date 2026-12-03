import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { observeDialogHeader } from '../../common/dom/dialog-header';
import { installBackdropDismiss } from '../../common/dom/dialog-backdrop';
import { buttonStyles } from '../../styles/button.styles';
import { dialogStyles } from '../../styles/dialog.styles';
import { helpProseStyles } from '../../styles/help-prose.styles';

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

/**
 * Presentational native dialog for a safe, already-sanitised content fragment.
 *
 * @fires app-content-dialog-close - The user dismissed the dialog.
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
			dialog.scrollTop = 0;
			const body = this.renderRoot.querySelector<HTMLElement>('.modal-content');
			if (body) body.scrollTop = 0;
			this.renderRoot
				.querySelector<HTMLElement>('#content-dialog-title')
				?.focus({ preventScroll: true });
		}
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
								? this.contentNodes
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
