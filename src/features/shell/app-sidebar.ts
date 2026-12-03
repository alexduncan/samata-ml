import { count, params } from '@nanostores/i18n';
import { StoreController } from '@nanostores/lit';
import { css, html, LitElement, nothing } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { $format, i18n } from '../../i18n';
import { HELP_ROUTES } from '../../router/help-routes';
import { $route, navigate } from '../../router/router';
import { resetProject } from '../../stores/dataset.store';
import {
	captureProjectReset,
	getTrainingService,
	type ProjectResetCapture,
	type ProjectResetToken
} from '../models/training/training-service';
import {
	$sidebarState,
	createSidebarCueTracker,
	mountSidebarDescriptor
} from '../../stores/sidebar.store';
import { chicletStyles } from '../../styles/chiclet.styles';
import { buttonStyles } from '../../styles/button.styles';
import { dialogStyles } from '../../styles/dialog.styles';
import { modelSwatchStyles } from '../../styles/model-swatch.styles';
import { workflowDotStyles } from '../../styles/workflow-dot.styles';

const messages = i18n('app-sidebar', {
	brand: 'samatā.ml',
	tagline: 'Machine Learning in Your Browser',
	project: 'Project',
	newProject: 'New Project',
	deleteProject: 'Delete Project',
	deleteWarning:
		'This permanently deletes your dataset, target selection and trained models. This cannot be undone.',
	cancelDelete: 'Cancel',
	deleting: 'Deleting project…',
	deleteBusy: 'The project is busy. Try again.',
	deleteStale: 'The project has changed. Close this confirmation and open it again.',
	deleteFailed: 'The project could not be deleted. Try again.',
	deletePending: 'The project was deleted. Finish saving to continue.',
	deleteSuperseded:
		'The saved project has changed. Review the current project before deleting again.',
	retrySave: 'Retry saving',
	checkSave: 'Check save status',
	reload: 'Reload',
	reloadRequired:
		'Reload to continue. If this problem remains, use a version of samatā.ml compatible with your saved data.',
	workflow: 'Workflow',
	loadData: 'Load Data',
	setTarget: 'Set Target',
	trainModels: 'Train Models',
	allTrained: 'All Trained Models',
	trainNew: 'Train New Model',
	trainAnother: 'Train Another Model',
	trainingNew: 'Training New Model…',
	suggestedNextStep: 'Suggested next step',
	featureCount: params<{ formatted: string }>(
		count({ one: '{formatted} feature', many: '{formatted} features' })
	),
	compareResults: 'Compare Results',
	dataset: 'Dataset',
	target: 'Target',
	rows: params<{ formatted: string }>(
		count({ one: '{formatted} row', many: '{formatted} rows' })
	),
	columns: params<{ formatted: string }>(
		count({ one: '{formatted} column', many: '{formatted} columns' })
	),
	model: params<{ num: string }>('Model {num}'),
	trained: 'trained',
	numeric: 'Numeric',
	categorical: 'Categorical',
	boolean: 'Boolean',
	date: 'Date',
	time: 'Time',
	datetime: 'Date/time',
	text: 'Text',
	about: 'about',
	privacy: 'privacy',
	help: 'help'
});

const suggestionId = 'workflow-suggestion';
type DeleteState =
	| 'idle'
	| 'deleting'
	| 'busy'
	| 'stale'
	| 'failed'
	| 'pending'
	| 'reload-required';

/** Connected workflow navigation and read-only dataset, target and model summaries. */
@customElement('app-sidebar')
export class AppSidebar extends LitElement {
	/** Hides deleted-project details while the shell recovers the saved reset. */
	@property({ attribute: false }) accessor projectRecoveryPending = false;
	@state() private accessor deleteState: DeleteState = 'idle';
	@state() private accessor deleteToken: ProjectResetToken | null = null;
	@state() private accessor showSupersededNotice = false;
	@query('#delete-project-dialog') private accessor deleteDialog!: HTMLDialogElement | null;
	private deleteCapture: ProjectResetCapture | undefined;
	private deleteInvoker: HTMLButtonElement | undefined;

	private readonly sidebar = new StoreController(this, $sidebarState);
	private readonly cueTracker = createSidebarCueTracker();
	private readonly cue = new StoreController(this, this.cueTracker.cue);
	private readonly translations = new StoreController(this, messages);
	private readonly formatter = new StoreController(this, $format);
	private unmountDescriptor: (() => void) | undefined;
	private renderedDot: HTMLElement | null = null;
	private arrivalFrame: number | undefined;
	private arrival: HTMLElement | undefined;

	static override readonly styles = [
		chicletStyles,
		modelSwatchStyles,
		buttonStyles,
		dialogStyles,
		css`
			:host {
				display: flex;
				position: fixed;
				flex-direction: column;
				z-index: 100;
				inset-block: 0;
				inset-inline-end: auto;
				inset-inline-start: 0;
				box-shadow: var(--shadow-sidebar);
				background-color: var(--stone-150);
				inline-size: var(--sidebar-width);
				min-block-size: 100dvh;
				overflow-y: auto;
			}
			:host([hidden]) {
				display: none;
			}
			.brand {
				margin-inline: 1.25rem;
				margin-block: 1.25rem 0;
				color: var(--stone-900);
				font-weight: 600;
				font-size: 1.75rem;
				line-height: normal;
			}
			.tagline {
				margin-inline: 1.25rem;
				margin-block: 0 1.25rem;
				color: var(--stone-800);
				font-weight: 300;
				font-size: 0.875rem;
				line-height: 1rem;
			}
			.project {
				display: grid;
				grid-template-columns: minmax(0, 1fr) 2.5rem;
				grid-template-areas: 'title button' 'id button';
				margin-inline: 1.25rem;
				margin-block: 0;
				border: 1px solid var(--stone-400);
				border-radius: 0.5rem;
				background-color: var(--stone-200);
				padding-inline: 0.75rem 0.5rem;
				padding-block: 0.5rem;
				min-block-size: 2.5rem;
			}
			.project h2 {
				grid-area: title;
				margin: 0;
				color: var(--stone-900);
				font-weight: 700;
				font-size: 1rem;
				line-height: normal;
			}
			.project-name {
				grid-area: id;
				margin: 0;
				color: var(--stone-900);
			}
			.project-settings {
				grid-area: button;
				align-self: center;
				justify-self: center;
				min-inline-size: 24px;
				min-block-size: 24px;
			}
			.project-settings:disabled {
				cursor: not-allowed;
				color: var(--stone-400);
			}
			.project-symbols {
				display: none;
			}
			.project-notice {
				margin-inline: 1.25rem;
			}
			.workflow {
				flex-grow: 1;
				margin-inline: 1.25rem;
				margin-block: 1rem;
			}
			.steps {
				padding: 0;
				list-style-type: none;
				list-style-position: inside;
			}
			.step {
				position: relative;
				border: 1px solid var(--stone-350);
				overflow: hidden;
				font-size: 1rem;
			}
			.step + .step {
				margin-block-start: -1px;
			}
			.step:first-child {
				border-start-start-radius: 0.25rem;
				border-start-end-radius: 0.25rem;
			}
			.step:last-child {
				border-end-start-radius: 0.25rem;
				border-end-end-radius: 0.25rem;
			}
			.step:has(> .step-link[aria-current], > .step-link > .step-link-small[aria-current]) {
				z-index: 1;
				border-color: var(--blue-700);
			}
			.step:has(> .step-link[aria-current], > .step-link > .step-link-small[aria-current])
				> .step-link {
				background-color: var(--surface);
				color: var(--blue-800);
			}
			.step-link {
				display: grid;
				position: relative;
				grid-template-columns: 2rem minmax(0, 1fr);
				grid-template-areas: 'num label chiclets' 'num value chiclets';
				align-items: center;
				color: var(--stone-700);
				font-weight: 500;
				text-decoration: none;
			}
			.step-num {
				grid-area: num;
				align-self: start;
				font-size: 1.125rem;
				line-height: 3rem;
				text-align: center;
			}
			.step-label {
				grid-area: label;
				line-height: 3rem;
			}
			.step-link[aria-current] .step-label {
				font-weight: 600;
			}
			.step-label-small {
				grid-area: label;
				padding-block-start: 0.375rem;
				font-weight: 600;
				font-size: 0.75rem;
			}
			.step-value {
				grid-area: value;
				padding-block-end: 0.375rem;
				min-inline-size: 0;
				overflow: hidden;
				font-weight: 400;
				text-overflow: ellipsis;
				white-space: nowrap;
			}
			.step-chiclets {
				grid-area: chiclets;
				padding-inline-end: 0.5rem;
			}
			.project-name,
			.step-label,
			.step-label-small,
			.step-chiclets,
			:is(.step-model-link, .step-train-new) {
				min-inline-size: 0;
				overflow-wrap: anywhere;
			}
			.step-model-navigation {
				grid-template-areas: 'num label' 'num value';
			}
			.step-link-small {
				grid-area: label;
				padding-block: 0.5rem 0.375rem;
				color: var(--stone-700);
				font-weight: 600;
				font-size: 0.75rem;
			}
			.step-link-small[aria-current] {
				color: var(--blue-800);
			}
			.step-models {
				display: flex;
				grid-area: value;
				flex-direction: column;
				gap: 0.25rem;
				margin: 0;
				padding-inline: 0 0.5rem;
				padding-block: 0.25rem 0.5rem;
				list-style: none;
			}
			:is(.step-model-link, .step-train-new) {
				display: flex;
				position: relative;
				flex-wrap: wrap;
				align-items: center;
				gap: 0.375rem;
				border: 1px solid var(--stone-350);
				border-radius: 0.25rem;
				background-color: var(--stone-100);
				padding-inline: 0.75rem 0.5rem;
				padding-block: 0.5rem;
				color: var(--stone-700);
				text-decoration: none;
			}
			.step-trained-model {
				padding-inline-start: 0.5rem;
			}
			.step-model-name {
				flex: 1 1 7rem;
				min-inline-size: 0;
				overflow: hidden;
				text-overflow: ellipsis;
				white-space: nowrap;
			}
			.step-trained-model .chiclet {
				margin-inline-start: auto;
			}
			:is(.step-model-link, .step-train-new)[aria-current] {
				border-color: var(--blue-700);
				background-color: var(--surface);
				color: var(--blue-700);
				font-weight: 600;
			}
			a.step-link:hover,
			a:is(.step-model-link, .step-train-new):hover {
				border-color: var(--stone-900);
				background-color: var(--surface);
				color: var(--stone-900);
			}
			a:focus-visible {
				outline: 2px solid var(--focus-ring);
				outline-offset: -2px;
			}
			.visually-hidden {
				position: absolute;
				clip-path: inset(50%);
				margin: -1px;
				border: 0;
				padding: 0;
				inline-size: 1px;
				block-size: 1px;
				overflow: hidden;
				white-space: nowrap;
			}
			footer {
				margin-block-start: auto;
				border-block-start: 1px solid var(--stone-250);
				padding-inline: 1.25rem;
				padding-block: 1rem;
				color: var(--stone-700);
				font-size: 1rem;
				line-height: normal;
			}
			footer a {
				color: var(--stone-800);
				text-decoration: underline;
			}
			footer a:focus-visible {
				outline-offset: 2px;
			}
			@media (prefers-reduced-motion: no-preference) {
				.step-link,
				:is(.step-model-link, .step-train-new) {
					transition:
						background-color 500ms ease,
						border-color 500ms ease,
						color 500ms ease;
				}
			}
			@media (width < 50rem) {
				:host {
					position: static;
					inset: auto;
					inline-size: auto;
					block-size: auto;
					min-block-size: 0;
				}
				.step-link:has(.step-chiclets) {
					grid-template-columns: 2rem minmax(0, 1fr);
					grid-template-areas: 'num label' 'num value' 'num chiclets';
				}
				.step-chiclets {
					display: flex;
					flex-wrap: wrap;
					gap: 0.25rem;
					padding-block-end: 0.5rem;
				}
			}
		`,
		workflowDotStyles
	];

	override connectedCallback(): void {
		super.connectedCallback();
		this.cueTracker.start();
		this.unmountDescriptor = mountSidebarDescriptor();
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		this.cueTracker.stop();
		this.unmountDescriptor?.();
		this.unmountDescriptor = undefined;
		this.clearArrival();
		this.renderedDot = null;
	}

	override updated(): void {
		const dot = this.renderRoot.querySelector<HTMLElement>('.dot');
		if (dot === this.renderedDot) return;
		this.clearArrival();
		this.renderedDot = dot;
		if (!dot) return;

		const cue = this.cue.value;
		this.arrivalFrame = requestAnimationFrame(() => {
			this.arrivalFrame = undefined;
			if (
				!this.isConnected ||
				!dot.isConnected ||
				dot !== this.renderedDot ||
				cue !== this.cue.value ||
				!matchMedia('(prefers-reduced-motion: no-preference)').matches
			)
				return;

			const { x, y, width, height } = dot.getBoundingClientRect();
			if (width === 0 || height === 0) return;
			const burst = this.ownerDocument.createElement('span');
			burst.className = 'workflow-dot-burst';
			burst.setAttribute('aria-hidden', 'true');
			burst.style.left = `${x + width / 2}px`;
			burst.style.top = `${y + height / 2}px`;
			this.arrival = burst;
			this.ownerDocument.body.append(burst);

			const remove = () => {
				burst.remove();
				if (this.arrival === burst) this.arrival = undefined;
			};
			const [animation] = burst.getAnimations();
			if (animation) void animation.finished.then(remove, remove);
			else remove();
		});
	}

	private clearArrival(): void {
		if (this.arrivalFrame !== undefined) cancelAnimationFrame(this.arrivalFrame);
		this.arrivalFrame = undefined;
		this.arrival?.remove();
		this.arrival = undefined;
	}

	private async openDeleteProject(event: Event): Promise<void> {
		const dialog = this.deleteDialog;
		if (!dialog || dialog.open || this.deleteCapture || this.projectRecoveryPending) return;
		this.deleteInvoker = event.currentTarget as HTMLButtonElement;
		this.deleteCapture = captureProjectReset();
		this.showSupersededNotice = false;
		this.deleteState = 'idle';
		this.deleteToken = null;
		await this.updateComplete;
		if (!this.isConnected || this.projectRecoveryPending) {
			this.deleteCapture = undefined;
			this.deleteInvoker = undefined;
			return;
		}
		this.deleteInvoker.focus({ preventScroll: true });
		dialog.showModal();
	}

	private get deletionGuarded(): boolean {
		return this.deleteState === 'deleting' || this.deleteToken !== null;
	}

	private cancelDeleteProject(event: Event): void {
		if (this.deletionGuarded) event.preventDefault();
	}

	private closeDeleteProject(): void {
		if (!this.deletionGuarded) this.deleteDialog?.close();
	}

	private afterDeleteClose(): void {
		const invoker = this.deleteInvoker;
		this.deleteCapture = undefined;
		this.deleteInvoker = undefined;
		this.deleteToken = null;
		this.deleteState = 'idle';
		invoker?.focus({ preventScroll: true });
	}

	private async confirmDeleteProject(): Promise<void> {
		const dialog = this.deleteDialog;
		const capture = this.deleteCapture;
		const token = this.deleteToken;
		if (!dialog?.open || !capture || this.deleteState === 'deleting') return;
		this.deleteState = 'deleting';
		dialog.setAttribute('closedby', 'none');
		const result = token
			? await getTrainingService().retryProjectResetSave(token)
			: await resetProject(capture);
		if (!this.isConnected || !dialog.open || capture !== this.deleteCapture) return;
		if (result.ok) {
			const route = $route.get();
			const dataVisible = route.kind === 'workflow' && route.path === '/data';
			if (!dataVisible) this.deleteInvoker = undefined;
			dialog.close();
			if (!dataVisible) navigate('/data', { replace: true });
			return;
		}
		switch (result.code) {
			case 'conflict':
				if (token) {
					this.showSupersededNotice = true;
					dialog.close();
					return;
				}
				this.deleteState = 'stale';
				break;
			case 'busy':
				this.deleteState = 'busy';
				break;
			case 'saving-failed':
				this.deleteState =
					result.disposition === 'reload-required' ? 'reload-required' : 'failed';
				break;
			case 'committed-pending':
				this.deleteToken = result.token;
				this.deleteState =
					result.disposition === 'reload-required' ? 'reload-required' : 'pending';
				break;
		}
		await this.updateComplete;
		if (this.isConnected && dialog.open && capture === this.deleteCapture)
			dialog
				.querySelector<HTMLButtonElement>('[data-recovery-action]')
				?.focus({ preventScroll: true });
	}

	private renderDeleteDialog(t: ReturnType<typeof messages.get>) {
		const state = this.deleteState;
		const actionable = state !== 'deleting' && state !== 'stale';
		const alert = {
			idle: undefined,
			deleting: undefined,
			busy: t.deleteBusy,
			stale: t.deleteStale,
			failed: t.deleteFailed,
			pending: t.deletePending,
			'reload-required': t.reloadRequired
		}[state];
		const description = alert ? 'delete-project-alert' : nothing;
		return html`
			<dialog
				id="delete-project-dialog"
				class="confirm-dialog"
				aria-labelledby="delete-project-title"
				aria-describedby="delete-project-warning"
				closedby=${this.deletionGuarded ? 'none' : 'closerequest'}
				@cancel=${this.cancelDeleteProject}
				@close=${this.afterDeleteClose}>
				<div class="confirm-header">
					<h2 id="delete-project-title">${t.deleteProject}</h2>
				</div>
				<div class="confirm-body">
					<p id="delete-project-warning">${t.deleteWarning}</p>
					${state === 'deleting' ? html`<p role="status">${t.deleting}</p>` : nothing}
					${alert
						? html`<p id="delete-project-alert" role="alert">${alert}</p>`
						: nothing}
				</div>
				<div class="confirm-footer">
					<button
						type="button"
						class="btn"
						autofocus
						?disabled=${this.deletionGuarded}
						?data-recovery-action=${state === 'stale'}
						aria-describedby=${state === 'stale' ? description : nothing}
						@click=${this.closeDeleteProject}>
						${t.cancelDelete}
					</button>
					${state === 'reload-required'
						? html`
								<button
									type="button"
									class="btn btn-primary"
									data-recovery-action
									aria-describedby=${description}
									@click=${() => window.location.reload()}>
									${t.reload}
								</button>
								${this.deleteToken
									? html`
											<button
												type="button"
												class="btn"
												aria-describedby=${description}
												@click=${this.confirmDeleteProject}>
												${t.checkSave}
											</button>
										`
									: nothing}
							`
						: html`
								<button
									type="button"
									class=${state === 'pending' ? 'btn btn-primary' : 'btn btn-red'}
									?disabled=${!actionable}
									?data-recovery-action=${Boolean(alert) && actionable}
									aria-describedby=${description}
									@click=${this.confirmDeleteProject}>
									${state === 'pending' ? t.retrySave : t.deleteProject}
								</button>
							`}
				</div>
			</dialog>
		`;
	}

	override render() {
		const state = this.sidebar.value;
		const t = this.translations.value;
		const format = this.formatter.value;
		const cue = this.projectRecoveryPending ? null : this.cue.value;
		const targetDisplayName = state.targetDisplayName?.trim();
		const targetName = state.target?.name;
		const targetLabel =
			targetDisplayName && targetDisplayName !== targetName
				? `${targetDisplayName} ${targetName}`
				: targetName;
		const dot = html`<span class="dot" aria-hidden="true"></span>`;
		return html`
			<p class="brand">${t.brand}</p>
			<p class="tagline">${t.tagline}</p>
			<section class="project" aria-label=${t.project}>
				<h2>${t.project}</h2>
				<span class="project-name">${t.newProject}</span>
				<svg class="project-symbols" aria-hidden="true" focusable="false">
					<symbol
						id="delete"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="1.5">
						<path
							d="M4 7h16M10 11v6M14 11v6M5 7l1 12q.2 1.8 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4q0-1 1-1h4q1 0 1 1v3" />
					</symbol>
				</svg>
				<button
					type="button"
					class="btn-icon project-settings"
					aria-label=${t.deleteProject}
					?disabled=${this.projectRecoveryPending}
					@click=${this.openDeleteProject}>
					<svg aria-hidden="true" focusable="false"><use href="#delete"></use></svg>
				</button>
			</section>
			${this.showSupersededNotice
				? html`<p class="project-notice" role="status">${t.deleteSuperseded}</p>`
				: nothing}
			${this.renderDeleteDialog(t)}
			<nav class="workflow" aria-label=${t.workflow}>
				<ol class="steps">
					<li class="step">
						<a
							class="step-link"
							href="/data"
							aria-describedby=${cue === 'data' ? suggestionId : nothing}
							aria-current=${state.current.data ?? nothing}>
							<span class="step-num">1</span>
							${state.dataset && !this.projectRecoveryPending
								? html`<span class="step-label-small">${t.dataset}</span
										><span class="step-value">${state.dataset.name}</span>
										<span class="step-chiclets"
											><span class="chiclet"
												>${t.rows({
													formatted: format.number(state.dataset.rows)
												})(state.dataset.rows)}</span
											>
											<span class="chiclet"
												>${t.columns({
													formatted: format.number(state.dataset.columns)
												})(state.dataset.columns)}</span
											></span
										>`
								: html`<span class="step-label">${t.loadData}</span>`}
							${cue === 'data' ? dot : nothing}
						</a>
					</li>
					<li class="step">
						<a
							class="step-link"
							href="/target"
							aria-describedby=${cue === 'target' ? suggestionId : nothing}
							aria-current=${state.current.target ?? nothing}>
							<span class="step-num">2</span>
							${state.target && !this.projectRecoveryPending
								? html`<span class="step-label-small">${t.target}</span
										><span class="step-value">${targetLabel}</span>${state
											.target.type
											? html`<span class="step-chiclets"
													><span class="chiclet"
														>${t[state.target.type]}</span
													></span
												>`
											: nothing}`
								: html`<span class="step-label">${t.setTarget}</span>`}
							${cue === 'target' ? dot : nothing}
						</a>
					</li>
					<li class="step">
						${!state.canTrain || this.projectRecoveryPending
							? html`<a
									class="step-link"
									href="/models"
									aria-current=${state.current.models ?? nothing}>
									<span class="step-num">3</span>
									<span class="step-label">${t.trainModels}</span>
								</a>`
							: html`<div class="step-link step-model-navigation">
									<span class="step-num">3</span>
									<a
										href="/models"
										class="step-link-small"
										aria-current=${state.current.models ?? nothing}>
										${t.allTrained}
									</a>
									<ul class="step-models">
										${repeat(
											state.models,
											(model) => model.num,
											(model) => html`
												<li class="step-model">
													<a
														class="step-model-link step-trained-model"
														href="/models/${model.num}"
														aria-current=${model.current ?? nothing}>
														<span class="swatch swatch-${model.colour}"
															>${format.number(model.num)}</span
														>
														<span class="step-model-name">
															${model.name ??
															t.model({
																num: format.number(model.num)
															})}
														</span>
														${model.featureCount === undefined
															? nothing
															: html`<span class="chiclet">
																	${t.featureCount({
																		formatted: format.number(
																			model.featureCount
																		)
																	})(model.featureCount)}
																</span>`}
														<span class="visually-hidden"
															>${t.trained}</span
														>
													</a>
												</li>
											`
										)}
										${state.provisionalVisible
											? html`<li class="step-model">
													<span
														class="step-model-link"
														aria-current=${state.current.provisional ??
														nothing}
														>${t.trainingNew}</span
													>
												</li>`
											: state.models.length
												? html`<li class="step-model">
														<a
															class="step-model-link"
															href="/models/new"
															aria-describedby=${cue ===
															'train-another'
																? suggestionId
																: nothing}
															>${t.trainAnother}${cue ===
															'train-another'
																? dot
																: nothing}</a
														>
													</li>`
												: html`<li class="step-model">
														<a
															class="step-train-new"
															href="/models/new"
															aria-describedby=${cue === 'train-new'
																? suggestionId
																: nothing}
															>${t.trainNew}${cue === 'train-new'
																? dot
																: nothing}</a
														>
													</li>`}
									</ul>
								</div>`}
					</li>
					<li class="step">
						<a
							class="step-link"
							href="/results"
							aria-describedby=${cue === 'results' ? suggestionId : nothing}
							aria-current=${state.current.results ?? nothing}
							><span class="step-num">4</span
							><span class="step-label">${t.compareResults}</span>${cue === 'results'
								? dot
								: nothing}</a
						>
					</li>
				</ol>
				${cue
					? html`<span id=${suggestionId} class="visually-hidden"
							>${t.suggestedNextStep}</span
						>`
					: nothing}
			</nav>
			<footer>
				<a href="/about">${t.about}</a> <span aria-hidden="true">  |  </span>
				<a href="/privacy">${t.privacy}</a> <span aria-hidden="true">  |  </span>
				<a href=${HELP_ROUTES.hub}>${t.help}</a>
			</footer>
		`;
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-sidebar': AppSidebar;
	}
}
