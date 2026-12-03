import { css, html, LitElement, type PropertyValues } from 'lit';
import { customElement, state } from 'lit/decorators.js';

const activeTooltips = new WeakMap<Document, UiTooltip>();
const hoverDelay = 500;
const leaveDelay = 80;

/**
 * Presents short supplemental text beside a native trigger or a read-only value.
 * The consumer associates the trigger with the tooltip text in the same DOM tree.
 *
 * @slot - The single native trigger or focusable, read-only value.
 * @slot tooltip - A span with an ID, `role="tooltip"` and non-interactive text.
 */
@customElement('ui-tooltip')
export class UiTooltip extends LitElement {
	static override styles = css`
		:host {
			display: inline;
		}

		:host([hidden]),
		.surface[hidden] {
			display: none;
		}

		.surface {
			position: fixed;
			z-index: 20;
			box-sizing: border-box;
			margin: 0;
			inline-size: max-content;
		}

		.surface::before {
			position: absolute;
			inset: -6px 0;
			content: '';
		}

		::slotted([slot='tooltip']) {
			display: flex;
			flex-direction: column;
			gap: 0.125rem;
			box-shadow:
				0 1px 2px color-mix(in srgb, var(--model-swatch-ink) 20%, transparent),
				0 0.25rem 0.5rem color-mix(in srgb, var(--model-swatch-ink) 30%, transparent);
			border-radius: 0.5rem;
			background-color: var(--neutral-900);
			padding: 0.375rem 0.75rem;
			min-inline-size: 0;
			color: var(--surface);
			font-weight: 400;
			font-size: 0.875rem;
			line-height: 1.125rem;
			text-align: center;
			overflow-wrap: anywhere;
		}

		::slotted([slot='tooltip'].help-tooltip) {
			background-color: var(--surface);
			color: var(--neutral-900);
		}

		@media (forced-colors: active) {
			.surface {
				border: 1px solid CanvasText;
				border-radius: 0.5rem;
			}
		}
	`;

	@state() private accessor opened = false;
	private trigger: HTMLElement | null = null;
	private description: HTMLSpanElement | null = null;
	private triggerEvents: AbortController | null = null;
	private openEvents: AbortController | null = null;
	private visibilityObserver: IntersectionObserver | null = null;
	private sizeObserver: ResizeObserver | null = null;
	private openTimer: number | undefined;
	private closeTimer: number | undefined;
	private placementFrame: number | undefined;
	private triggerHovered = false;
	private surfaceHovered = false;
	private keyboardFocused = false;
	private touchPinned = false;
	private pointerType = '';
	private suppressed = false;

	override connectedCallback(): void {
		super.connectedCallback();
		if (this.hasUpdated) this.assignSlots();
	}

	override disconnectedCallback(): void {
		this.clearTrigger();
		super.disconnectedCallback();
	}

	override firstUpdated(): void {
		this.assignSlots();
	}

	override updated(changed: PropertyValues): void {
		if (changed.has('opened') && this.opened) this.observePosition();
	}

	override render() {
		return html`<slot @slotchange=${this.assignSlots}></slot>
			<div
				class="surface"
				?hidden=${!this.opened}
				@pointerenter=${this.enterSurface}
				@pointerleave=${this.leaveSurface}>
				<slot name="tooltip" @slotchange=${this.assignSlots}></slot>
			</div>`;
	}

	private assignSlots(): void {
		const triggers = this.renderRoot
			.querySelector<HTMLSlotElement>('slot:not([name])')!
			.assignedElements();
		const descriptions = this.renderRoot
			.querySelector<HTMLSlotElement>('slot[name="tooltip"]')!
			.assignedElements();
		const trigger =
			triggers.length === 1 && triggers[0] instanceof HTMLElement ? triggers[0] : null;
		const description =
			descriptions.length === 1 && descriptions[0] instanceof HTMLSpanElement
				? descriptions[0]
				: null;

		if (trigger === this.trigger && description === this.description) return;
		this.clearTrigger();
		if (!this.isConnected || !trigger || !description) return;
		this.trigger = trigger;
		this.description = description;
		this.triggerEvents = new AbortController();
		const options = { signal: this.triggerEvents.signal };
		trigger.addEventListener('pointerenter', this.enterTrigger, options);
		trigger.addEventListener('pointerleave', this.leaveTrigger, options);
		trigger.addEventListener('pointerdown', this.recordPointer, options);
		trigger.addEventListener('pointercancel', this.clearPointer, options);
		trigger.addEventListener('focus', this.focusTrigger, options);
		trigger.addEventListener('blur', this.blurTrigger, options);
		trigger.addEventListener('click', this.activateTrigger, options);
		if (trigger.matches(':focus-visible')) this.focusTrigger();
	}

	private clearTrigger(): void {
		this.close();
		this.triggerEvents?.abort();
		this.triggerEvents = null;
		this.trigger = null;
		this.description = null;
		this.triggerHovered = false;
		this.keyboardFocused = false;
		this.pointerType = '';
		this.suppressed = false;
	}

	private enterTrigger = (event: PointerEvent): void => {
		if (event.pointerType === 'touch' || event.buttons !== 0) return;
		this.triggerHovered = true;
		this.cancelClose();
		if (this.opened || this.suppressed) return;
		window.clearTimeout(this.openTimer);
		this.openTimer = window.setTimeout(() => {
			this.openTimer = undefined;
			if (this.triggerHovered) this.open();
		}, hoverDelay);
	};

	private leaveTrigger = (): void => {
		this.triggerHovered = false;
		window.clearTimeout(this.openTimer);
		this.openTimer = undefined;
		this.releaseSuppression();
		this.closeWhenIdle();
	};

	private enterSurface(event: PointerEvent): void {
		if (event.pointerType === 'touch') return;
		this.surfaceHovered = true;
		this.cancelClose();
	}

	private leaveSurface(): void {
		this.surfaceHovered = false;
		this.releaseSuppression();
		this.closeWhenIdle();
	}

	private recordPointer = (event: PointerEvent): void => {
		this.pointerType = event.pointerType;
	};

	private clearPointer = (): void => {
		this.pointerType = '';
	};

	private focusTrigger = (): void => {
		if (this.pointerType === 'touch' || !this.trigger?.matches(':focus-visible')) return;
		this.keyboardFocused = true;
		this.open();
	};

	private blurTrigger = (): void => {
		this.keyboardFocused = false;
		this.touchPinned = false;
		this.releaseSuppression();
		this.closeWhenIdle();
	};

	private activateTrigger = (event: MouseEvent): void => {
		const isTouch =
			(event instanceof PointerEvent && event.pointerType === 'touch') ||
			(this.pointerType === 'touch' && event.detail > 0);
		this.pointerType = '';
		if (
			this.trigger?.matches(
				'a, button, input, select, textarea, [role="button"], [role="link"]'
			)
		) {
			this.dismiss();
			return;
		}
		if (!isTouch || !this.trigger?.hasAttribute('data-tooltip-touch')) return;
		if (this.opened) {
			this.dismiss();
			return;
		}
		this.suppressed = false;
		this.touchPinned = true;
		this.open();
	};

	private dismiss(): void {
		this.suppressed = this.triggerHovered || this.keyboardFocused;
		this.close();
	}

	private releaseSuppression(): void {
		if (!this.triggerHovered && !this.surfaceHovered && !this.keyboardFocused) {
			this.suppressed = false;
		}
	}

	private hasInterest(): boolean {
		return (
			this.triggerHovered || this.surfaceHovered || this.keyboardFocused || this.touchPinned
		);
	}

	private closeWhenIdle(): void {
		if (!this.opened || this.hasInterest()) return;
		this.cancelClose();
		this.closeTimer = window.setTimeout(() => {
			this.closeTimer = undefined;
			if (!this.hasInterest()) this.close();
		}, leaveDelay);
	}

	private cancelClose(): void {
		window.clearTimeout(this.closeTimer);
		this.closeTimer = undefined;
	}

	private open(): void {
		if (
			!this.isConnected ||
			!this.trigger ||
			!this.description?.id ||
			this.description.getAttribute('role') !== 'tooltip' ||
			!this.description.textContent?.trim() ||
			this.suppressed
		) {
			this.touchPinned = false;
			return;
		}
		this.cancelClose();
		if (this.opened) return;
		activeTooltips.get(this.ownerDocument)?.dismiss();
		activeTooltips.set(this.ownerDocument, this);
		this.opened = true;
	}

	private close(): void {
		window.clearTimeout(this.openTimer);
		this.openTimer = undefined;
		this.cancelClose();
		if (this.placementFrame !== undefined) window.cancelAnimationFrame(this.placementFrame);
		this.placementFrame = undefined;
		this.openEvents?.abort();
		this.openEvents = null;
		this.visibilityObserver?.disconnect();
		this.visibilityObserver = null;
		this.sizeObserver?.disconnect();
		this.sizeObserver = null;
		this.surfaceHovered = false;
		this.touchPinned = false;
		this.opened = false;
		if (activeTooltips.get(this.ownerDocument) === this)
			activeTooltips.delete(this.ownerDocument);
	}

	private observePosition(): void {
		const trigger = this.trigger;
		const surface = this.renderRoot.querySelector<HTMLElement>('.surface');
		if (!trigger || !surface || !this.place(surface, trigger)) return;
		this.openEvents = new AbortController();
		const options = { signal: this.openEvents.signal };
		const document = this.ownerDocument;
		document.addEventListener('keydown', this.handleEscape, { ...options, capture: true });
		document.addEventListener('pointerdown', this.dismissOutside, {
			...options,
			capture: true
		});
		for (let root = trigger.getRootNode(); ; ) {
			root.addEventListener('scroll', this.schedulePlacement, { ...options, capture: true });
			if (!(root instanceof ShadowRoot)) break;
			root = root.host.getRootNode();
		}
		window.addEventListener('resize', this.schedulePlacement, options);
		window.visualViewport?.addEventListener('scroll', this.schedulePlacement, options);
		window.visualViewport?.addEventListener('resize', this.schedulePlacement, options);
		this.visibilityObserver = new IntersectionObserver(
			([entry]) => {
				if (entry && entry.intersectionRatio < 1) this.dismiss();
			},
			{ threshold: 1 }
		);
		this.visibilityObserver.observe(trigger);
		this.sizeObserver = new ResizeObserver(this.schedulePlacement);
		this.sizeObserver.observe(trigger);
		this.sizeObserver.observe(surface);
	}

	private handleEscape = (event: KeyboardEvent): void => {
		if (event.key !== 'Escape') return;
		event.preventDefault();
		this.dismiss();
	};

	private dismissOutside = (event: PointerEvent): void => {
		if (!event.composedPath().includes(this)) this.dismiss();
	};

	private schedulePlacement = (): void => {
		if (!this.opened || this.placementFrame !== undefined) return;
		this.placementFrame = window.requestAnimationFrame(() => {
			this.placementFrame = undefined;
			const surface = this.renderRoot.querySelector<HTMLElement>('.surface');
			if (this.trigger && surface) this.place(surface, this.trigger);
		});
	};

	private place(surface: HTMLElement, trigger: HTMLElement): boolean {
		const rect = trigger.getBoundingClientRect();
		const viewport = window.visualViewport;
		const document = this.ownerDocument.documentElement;
		const inlineStart = viewport?.offsetLeft ?? 0;
		const blockStart = viewport?.offsetTop ?? 0;
		const width = viewport?.width ?? document.clientWidth;
		const height = viewport?.height ?? document.clientHeight;
		const inlineEnd = inlineStart + width;
		const blockEnd = blockStart + height;
		if (
			!rect.width ||
			!rect.height ||
			rect.left < inlineStart ||
			rect.right > inlineEnd ||
			rect.top < blockStart ||
			rect.bottom > blockEnd ||
			!this.description?.textContent?.trim()
		) {
			this.dismiss();
			return false;
		}

		surface.style.maxInlineSize = `${width}px`;
		const box = surface.getBoundingClientRect();
		// Leave room for the trigger's two-pixel focus outline and offset.
		const gap = 4;
		const roomAbove = rect.top - blockStart - gap;
		const roomBelow = blockEnd - rect.bottom - gap;
		const above = roomAbove >= box.height || (roomBelow < box.height && roomAbove >= roomBelow);
		const rtl = getComputedStyle(surface).direction === 'rtl';
		const aligned = rtl ? rect.right - box.width : rect.left;
		const left = Math.max(inlineStart, Math.min(aligned, inlineEnd - box.width));
		surface.style.insetInlineStart = `${rtl ? document.clientWidth - left - box.width : left}px`;
		surface.style.insetBlockStart = `${above ? rect.top - gap - box.height : rect.bottom + gap}px`;
		return true;
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'ui-tooltip': UiTooltip;
	}
}
