import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { params } from '@nanostores/i18n';
import { customElement, state } from 'lit/decorators.js';
import { StoreController } from '@nanostores/lit';
import { $online } from '../../common/pwa/connectivity';
import { HELP_ROUTES, isHelpPath } from '../../router/help-routes';
import { $route } from '../../router/router';
import { $appState, setSelectedColumn } from '../../stores/app.store';
import {
	$datasetLoad,
	$datasetResources,
	$previewRows,
	cancelDatasetLoad,
	changeDataset,
	clearDatasetResources,
	loadDatasetResources,
	loadPreviewRows,
	startDatasetLoad
} from '../../stores/dataset.store';
import { buildPreviewColumns, formatPreviewValue } from './preview-columns';
import { selectDataViewMode } from './data-view-mode';
import { toLoadProgressView, type LoadStageKind } from './load-progress';
import { loadSampleCatalogue, loadSampleDatasheet, loadSampleDescriptor } from './sample-datasets';
import { getTrainingService } from '../models/training/training-service';
import type { SampleDatasetIndex } from '../../types/sample-dataset';
import { buttonStyles } from '../../styles/button.styles';
import { dialogStyles } from '../../styles/dialog.styles';
import { notificationStyles } from '../../styles/notification.styles';
import { headingFocusStyles } from '../../styles/heading-focus.styles';
import { pageHeaderAppearance } from '../../styles/page-header.styles';
import './app-dataset-card';
import './app-datasheet-dialog';
import type { AppDatasheetDialog, DatasheetDialogLabels } from './app-datasheet-dialog';
import './app-upload-dataset-dialog';
import './app-dataset-preview';
import './app-column-details';
import type { AppDatasetPreview, PreviewLabels, PreviewLoadView } from './app-dataset-preview';
import type {
	VirtualTableColumn,
	VirtualTableRange,
	VirtualTableWindow
} from '../../components/ui-virtual-table';
import type { ColumnStats, RawRecord } from '../../types/dataset';
import type { SampleDatasetGuidance } from '../../types/sample-dataset';
import type { DatasetMetadata } from '../../types/dataset';
import { $format, i18n } from '../../i18n';
import { INGESTION_ERROR_MESSAGES, INGESTION_PHASE_LABELS } from './ingestion/errors';
import type { IngestionProgress } from './ingestion/pipeline';
import { StickyHeaderController } from '../shell/sticky-header-controller';

const noticeMessages = i18n('app-data-sample-notice', {
	samples: 'Sample datasets',
	offlineDownload:
		'You are offline. Reconnect to download this sample. You can still load a bundled sample or upload a CSV file.'
});

const datasheetMessages = i18n('app-data-datasheet', {
	remoteNotice: params<{ source: string }>(
		'When loaded, this dataset will be downloaded from {source}.'
	),
	remoteOfflineNote: 'You appear to be offline. Reconnect to download this dataset.',
	retry: 'Retry'
});

const DATASHEET_SOURCE_MARKER = '\uE000';

type DatasheetOwner =
	| { kind: 'selection'; sampleId: string }
	| { kind: 'preview'; sampleId: string; datasetId: string };

interface DatasheetFocusHandoff {
	controller: AbortController;
	view: string;
}

const changeMessages = i18n('app-data-change-dataset', {
	remote: 'Training in another tab',
	busy: 'The dataset is busy. Try again.',
	failed: 'The dataset could not be changed. Try again.',
	pending: 'The change is saved, but finishing is pending. Retry saving.',
	retry: 'Retry saving',
	changing: 'Changing…',
	change: 'Change Dataset'
});

const previewMessages = i18n('app-data-preview', {
	heading: params<{ name: string }>('{name} Preview'),
	datasheet: 'Datasheet',
	changeDataset: 'Change Dataset',
	loadingDescription: 'Loading dataset…',
	rowsColumns: params<{ rows: string; columns: string }>('{rows} rows | {columns} columns'),
	rowLimitNotice: params<{ limit: string; total: string }>(
		'Previewing the first {limit} of {total} rows. All rows are used for training.'
	),
	empty: 'No rows to preview.',
	retry: 'Retry',
	errorMessage: 'The preview could not be loaded.',
	unsupported: ', not used for training',
	progressLabel: 'Loading progress',
	preparing: 'Loading preview…',
	step: params<{ step: string; total: string }>('Step {step} of {total}'),
	loaded: params<{ name: string; rows: string; columns: string }>(
		'{name} loaded: {rows} rows, {columns} columns'
	)
});

const columnMessages = i18n('app-data-column-details', {
	helpLinkText: 'Inspect your data',
	identifierWarning:
		'Identifier column: likely identifies individual records and should usually be excluded from targets and model features.'
});

const columnHelpMessages = i18n('app-data-column-help', {
	description: 'Check what your columns contain before you choose a target or train a model.'
});

/** Formats a stored row window for the table with the active locale. */
function formatPreviewRows(
	records: readonly RawRecord[],
	columns: readonly ColumnStats[]
): readonly (readonly string[])[] {
	const formatNumber = numberFormatter();
	return records.map((record) =>
		record.values.map((value, index) => formatPreviewValue(value, columns[index], formatNumber))
	);
}

/** The cell number formatter for the active locale. */
function numberFormatter(): (value: number) => string {
	const format = $format.get();
	return (value) => format.number(value, { useGrouping: true, maximumFractionDigits: 20 });
}

/**
 * Connected root workflow view for Step 1: Load Data and Preview.
 * Follows specification/plans/step-1-load-data-and-preview.md.
 */
@customElement('app-data-view')
export class AppDataView extends LitElement {
	static override readonly styles = [
		headingFocusStyles,
		dialogStyles,
		buttonStyles,
		notificationStyles,
		css`
			:host {
				display: block;
			}

			.page-body {
				margin: 0 2rem 2rem;
			}

			.page-header {
				display: grid;
				position: sticky;
				grid-template-columns: minmax(0, 1fr) auto;
				grid-template-areas:
					'title       action'
					'description action';
				align-items: center;
				z-index: 10;
				box-sizing: border-box;
				inset-block-start: 0;
				${pageHeaderAppearance}
				padding: 1.5rem 2rem;
				inline-size: 100%;

				@media (max-height: 30rem) {
					position: static;
				}

				> h1 {
					grid-area: title;
					margin: 0;
					color: var(--stone-900);
					font-weight: 500;
					font-size: 1.5rem;
				}

				> p {
					grid-area: description;
					margin: 0;
					color: var(--stone-700);
					line-height: 1.75rem;
				}

				> button {
					grid-area: action;
					justify-self: end;
				}
			}

			.cards {
				display: grid;
				grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
				justify-content: center;
				gap: 1.5rem;
				margin: 0;
				padding: 0;
				list-style: none;
			}

			.card-item {
				display: flex;
				flex-direction: column;
			}

			.visually-hidden {
				position: absolute;
				clip-path: inset(50%);
				inline-size: 1px;
				block-size: 1px;
				overflow: hidden;
				white-space: nowrap;
			}

			.status-notice {
				display: flex;
				flex-direction: column;
				align-items: flex-start;
				gap: 0.75rem;
				padding-block: 1rem;
				color: var(--stone-700);
			}
		`
	];

	private readonly stickyHeader = new StickyHeaderController(this);
	private readonly appStateController = new StoreController(this, $appState);
	private readonly route = new StoreController(this, $route);
	private readonly resourcesController = new StoreController(this, $datasetResources);
	private readonly previewController = new StoreController(this, $previewRows);
	private readonly loadController = new StoreController(this, $datasetLoad);
	private readonly online = new StoreController(this, $online);

	@state() private accessor catalogueStatus: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
	@state() private accessor catalogue: SampleDatasetIndex | null = null;
	@state() private accessor catalogueError: string | null = null;

	@state() private accessor datasheetOwner: DatasheetOwner | null = null;
	@state() private accessor datasheetHeading = '';
	@state() private accessor datasheetContent: DocumentFragment | null = null;
	@state() private accessor datasheetSourceUrl: string | null = null;
	@state() private accessor datasheetStatus: 'loading' | 'ready' | 'error' = 'loading';

	@state() private accessor uploadOpen = false;

	@state() private accessor changeDatasetOpen = false;
	@state() private accessor changeDatasetError: string | null = null;
	@state() private accessor changeDatasetBusy = false;
	@state() private accessor changeDatasetPending = false;
	private changeIdentity: { datasetId: string; target: string | null } | null = null;
	private readonly changeMessagesController = new StoreController(this, changeMessages);
	private readonly noticeMessagesController = new StoreController(this, noticeMessages);
	private readonly datasheetMessagesController = new StoreController(this, datasheetMessages);
	private readonly columnMessagesController = new StoreController(this, columnMessages);
	private readonly columnHelp = new StoreController(this, columnHelpMessages);

	private cataloguePromise: Promise<void> | null = null;
	private catalogueSelection: symbol | null = null;
	private datasheetInvoker: HTMLElement | null = null;
	private datasheetFocusHandoff: DatasheetFocusHandoff | null = null;
	private uploadInvoker: HTMLElement | null = null;
	private ownedUpload: Promise<boolean> | null = null;
	private changeDatasetInvoker: HTMLElement | null = null;
	private datasheetSeq = 0;
	private abortController = new AbortController();
	/** Kind of the active load: set where a load starts, confirmed by uploads' validating stage. */
	private loadKind: LoadStageKind = 'sample';
	private previousStage: 'idle' | 'validating' | 'ingesting' = 'idle';
	private renderedMode: 'selection' | 'preview' | null = null;
	@state() private accessor loadedMessage = '';
	private resourcesDeferred: { promise: Promise<void>; resolve: () => void } | null = null;
	private previewLabelCache: {
		messages: unknown;
		format: unknown;
		labels: PreviewLabels;
	} | null = null;
	private columnCache: {
		metadata: DatasetMetadata | null;
		descriptor: SampleDatasetGuidance | null;
		format: unknown;
		columns: readonly VirtualTableColumn[];
	} | null = null;

	private get previewEl(): AppDatasetPreview | null {
		return this.renderRoot?.querySelector('app-dataset-preview') ?? null;
	}

	private get changeDatasetDialogElement(): HTMLDialogElement | null {
		return this.renderRoot?.querySelector('dialog.change-dataset-modal') ?? null;
	}

	override connectedCallback(): void {
		super.connectedCallback();
		if (this.abortController.signal.aborted) this.abortController = new AbortController();
		const appState = this.appStateController.value;
		if (appState.dataset && appState.data.mode === 'preview') {
			const datasetId = appState.dataset.id;
			const resources = this.resourcesController.value;
			if (resources.datasetId !== datasetId && resources.status !== 'loading') {
				queueMicrotask(() => {
					void loadDatasetResources(datasetId);
				});
			}
		} else if (selectDataViewMode(appState, this.loadController.value).mode === 'selection') {
			this.startCatalogueSelection();
		}
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		this.settleResources();
		this.stopCatalogueSelection();
		this.retireDatasheet();
		this.cancelDatasheetFocusHandoff();
		this.abortController.abort();
	}

	override willUpdate(changedProperties: PropertyValues): void {
		super.willUpdate(changedProperties);
		const appState = this.appStateController.value;
		const load = this.loadController.value;
		const { mode } = selectDataViewMode(appState, load);
		const datasheetView = this.datasheetViewIdentity();
		if (this.datasheetFocusHandoff && this.datasheetFocusHandoff.view !== datasheetView) {
			this.cancelDatasheetFocusHandoff();
		}
		if (this.datasheetOwner && !this.isDatasheetOwnerCurrent(this.datasheetOwner)) {
			const dialog = this.renderRoot.querySelector('app-datasheet-dialog');
			const focused = dialog && this.shadowRoot?.activeElement === dialog;
			this.retireDatasheet();
			if (focused) {
				const handoff = { controller: new AbortController(), view: datasheetView };
				this.datasheetFocusHandoff = handoff;
				void this.focusAfterDatasheetClose(dialog, handoff);
			}
		}

		// D26: once pass 1 of an owned upload succeeds, the in-page progress takes over and the
		// dialog goes with the selection template. Clearing the owner first means no close or
		// cancel event can abort pass 2.
		if (this.ownedUpload && load.stage === 'ingesting') {
			this.ownedUpload = null;
			this.uploadOpen = false;
		}
		if (load.stage === 'validating') this.loadKind = 'upload';
		if (this.previousStage === 'ingesting' && load.stage === 'idle' && !load.errorCode) {
			if (appState.dataset) {
				const format = $format.get();
				this.loadedMessage = previewMessages.get().loaded({
					name: appState.dataset.name,
					rows: format.number(appState.dataset.rowCount, { useGrouping: true }),
					columns: format.number(appState.dataset.columns.length, { useGrouping: true })
				});
			}
		} else if (load.stage !== 'idle' || mode === 'selection') {
			this.loadedMessage = '';
		}
		this.previousStage = load.stage;

		// Styling hook for `main:has(> app-data-view[preview])`, the document-wide table layout.
		this.toggleAttribute('preview', mode === 'preview');
	}

	override updated(changedProperties: PropertyValues): void {
		super.updated(changedProperties);
		if (this.resourcesReady()) this.settleResources();
		this.manageLoadFocus();

		const changeDialog = this.changeDatasetDialogElement;
		if (changeDialog) {
			if (this.changeDatasetOpen && !changeDialog.open) {
				try {
					changeDialog.showModal();
				} catch {
					changeDialog.open = true;
				}
			} else if (!this.changeDatasetOpen && changeDialog.open) {
				changeDialog.close();
			}
		}

		const appState = this.appStateController.value;
		const { mode } = selectDataViewMode(appState, this.loadController.value);
		if (mode === 'preview') this.stopCatalogueSelection();
		if (appState.dataset && appState.data.mode === 'preview') {
			const datasetId = appState.dataset.id;
			const resources = this.resourcesController.value;
			if (resources.datasetId !== datasetId && resources.status !== 'loading') {
				queueMicrotask(() => {
					void loadDatasetResources(datasetId);
				});
			}
		} else if (mode === 'selection') {
			this.startCatalogueSelection();
		}
	}

	/**
	 * Focuses the current page heading after rendering, unless cancelled or disconnected.
	 *
	 * @param signal - Cancels a superseded navigation's focus request.
	 */
	async focusHeading(signal: AbortSignal): Promise<void> {
		if (signal.aborted || !this.isConnected) return;
		await this.updateComplete;
		if (signal.aborted || !this.isConnected) return;
		const preview = this.previewEl;
		if (preview) {
			await preview.focusHeading(signal);
		} else {
			this.renderRoot.querySelector<HTMLElement>('.page-header > h1')?.focus({
				preventScroll: true
			});
		}
	}

	/**
	 * Moves focus across the load flow (D20): the preview heading once when a load enters the
	 * preview branch (the invoking control just unmounted), and the selection heading when a
	 * failed load returns to selection with its alert.
	 */
	private manageLoadFocus(): void {
		const { mode, showLoadAlert } = selectDataViewMode(
			this.appStateController.value,
			this.loadController.value
		);
		const previous = this.renderedMode;
		this.renderedMode = mode;
		if (previous === 'selection' && mode === 'preview') {
			if (this.loadController.value.stage === 'ingesting') {
				void this.previewEl?.focusHeading(this.abortController.signal);
			}
		} else if (previous === 'preview' && mode === 'selection' && showLoadAlert) {
			this.renderRoot.querySelector<HTMLElement>('.page-header > h1')?.focus({
				preventScroll: true
			});
		}
	}

	/** Whether metadata for the active dataset has finished loading, successfully or not. */
	private resourcesReady(): boolean {
		const { dataset } = this.appStateController.value;
		const resources = this.resourcesController.value;
		return (
			dataset !== null &&
			resources.datasetId === dataset.id &&
			(resources.status === 'ready' || resources.status === 'error')
		);
	}

	private settleResources(): void {
		this.resourcesDeferred?.resolve();
		this.resourcesDeferred = null;
	}

	/**
	 * Waits for active catalogue, resource and rendering operations to settle.
	 *
	 * In preview mode this also waits for the dataset's metadata and the table's geometry, so the
	 * router's single scroll restoration lands on a full-height document (D17).
	 */
	async whenSettled(): Promise<void> {
		await this.updateComplete;
		if (this.cataloguePromise) {
			try {
				await this.cataloguePromise;
			} catch {
				// Errors captured in component state
			}
		}
		const { dataset, data } = this.appStateController.value;
		if (dataset !== null && data.mode === 'preview') {
			if (!this.resourcesReady()) {
				this.resourcesDeferred ??= (() => {
					let resolve!: () => void;
					const promise = new Promise<void>((done) => (resolve = done));
					return { promise, resolve };
				})();
				await this.resourcesDeferred.promise;
			}
			await this.updateComplete;
			await this.previewEl?.whenSettled();
		}
		await this.updateComplete;
	}

	private startCatalogueSelection(): void {
		this.catalogueSelection ??= Symbol();
		if (this.catalogueStatus === 'idle') this.fetchCatalogue();
	}

	private stopCatalogueSelection(): void {
		if (!this.catalogueSelection) return;
		this.catalogueSelection = null;
		this.cataloguePromise = null;
		queueMicrotask(() => {
			if (!this.cataloguePromise && this.catalogueStatus !== 'ready') {
				this.catalogueStatus = 'idle';
				this.catalogueError = null;
			}
		});
	}

	private fetchCatalogue(): void {
		const selection = this.catalogueSelection;
		if (!selection || this.cataloguePromise) return;
		const current = () => {
			return (
				this.isConnected &&
				this.catalogueSelection === selection &&
				selectDataViewMode(this.appStateController.value, this.loadController.value)
					.mode === 'selection'
			);
		};
		const promise = Promise.resolve()
			.then(async () => {
				if (!current()) return;
				this.catalogueStatus = 'loading';
				this.catalogueError = null;
				try {
					const index = await loadSampleCatalogue();
					if (!current()) return;
					this.catalogue = index;
					this.catalogueStatus = 'ready';
				} catch (error) {
					if (!current()) return;
					this.catalogue = null;
					this.catalogueStatus = 'error';
					this.catalogueError = error instanceof Error ? error.message : String(error);
				}
			})
			.finally(() => {
				if (this.cataloguePromise === promise) this.cataloguePromise = null;
			});
		this.cataloguePromise = promise;
	}

	private handleUploadClick(e: MouseEvent): void {
		this.uploadInvoker = (e.currentTarget as HTMLElement) ?? null;
		this.uploadOpen = true;
	}

	private async handleUploadFileSelect(e: CustomEvent<{ file: File }>): Promise<void> {
		if ($datasetLoad.get().busy) return;
		this.loadKind = 'upload';
		const upload = startDatasetLoad({ kind: 'file', file: e.detail.file });
		this.ownedUpload = upload;
		const ok = await upload;
		if (this.ownedUpload !== upload) return;
		this.ownedUpload = null;
		if (ok) this.uploadOpen = false;
	}

	private handleUploadCancel(): void {
		if (!this.ownedUpload) return;
		this.ownedUpload = null;
		cancelDatasetLoad();
	}

	private handleUploadClose(): void {
		this.uploadOpen = false;
		this.handleUploadCancel();
	}

	private handleCardSelect(e: CustomEvent<{ datasetId: string; name: string }>): void {
		this.loadKind = 'sample';
		const sample = this.catalogue?.entries.find((entry) => entry.id === e.detail.datasetId);
		void startDatasetLoad(
			{ kind: 'sample', sampleId: e.detail.datasetId },
			{ name: e.detail.name, sampleOrigin: sample?.csvOrigin }
		);
	}

	private handleCardDatasheet(
		e: CustomEvent<{ datasetId: string; name: string; invoker?: HTMLElement }>
	): void {
		this.openDatasheet(
			{ kind: 'selection', sampleId: e.detail.datasetId },
			e.detail.name,
			e.detail.invoker ?? null
		);
	}

	private handlePreviewDatasheet(e: CustomEvent<{ invoker: HTMLButtonElement }>): void {
		const dataset = this.appStateController.value.dataset;
		if (!dataset?.sampleId) return;
		this.openDatasheet(
			{ kind: 'preview', sampleId: dataset.sampleId, datasetId: dataset.id },
			dataset.name,
			e.detail.invoker
		);
	}

	private isDatasheetOwnerCurrent(owner: DatasheetOwner): boolean {
		const appState = this.appStateController.value;
		const { mode } = selectDataViewMode(appState, this.loadController.value);
		if (!this.isConnected || mode !== owner.kind) return false;
		return (
			owner.kind === 'selection' ||
			(appState.dataset?.id === owner.datasetId &&
				appState.dataset.sampleId === owner.sampleId)
		);
	}

	private datasheetViewIdentity(): string {
		const appState = this.appStateController.value;
		const { mode } = selectDataViewMode(appState, this.loadController.value);
		return JSON.stringify([mode, appState.dataset?.id, appState.dataset?.sampleId]);
	}

	private cancelDatasheetFocusHandoff(): void {
		this.datasheetFocusHandoff?.controller.abort();
		this.datasheetFocusHandoff = null;
	}

	private async focusAfterDatasheetClose(
		dialog: AppDatasheetDialog,
		handoff: DatasheetFocusHandoff
	): Promise<void> {
		await this.updateComplete;
		await dialog.updateComplete;
		if (
			this.datasheetFocusHandoff !== handoff ||
			this.datasheetOwner !== null ||
			this.datasheetViewIdentity() !== handoff.view
		)
			return;
		await this.focusHeading(handoff.controller.signal);
		if (this.datasheetFocusHandoff === handoff) this.datasheetFocusHandoff = null;
	}

	private openDatasheet(owner: DatasheetOwner, name: string, invoker: HTMLElement | null): void {
		if (!this.isDatasheetOwnerCurrent(owner)) return;
		this.cancelDatasheetFocusHandoff();
		this.datasheetOwner = owner;
		this.datasheetHeading = name;
		this.datasheetInvoker = invoker;
		this.loadDatasheet(owner);
	}

	private loadDatasheet(owner: DatasheetOwner): void {
		const seq = ++this.datasheetSeq;
		const current = () =>
			this.datasheetSeq === seq &&
			this.datasheetOwner === owner &&
			this.isDatasheetOwnerCurrent(owner);
		this.datasheetStatus = 'loading';
		this.datasheetContent = null;
		this.datasheetSourceUrl = null;

		// Both loaders cache their transports. Invalidate the local owner only.
		void Promise.all([
			loadSampleDescriptor(owner.sampleId),
			loadSampleDatasheet(owner.sampleId)
		])
			.then(([descriptor, fragment]) => {
				if (!current()) return;
				const files = descriptor.files;
				this.datasheetContent = fragment;
				this.datasheetSourceUrl =
					files?.csvOrigin === 'remote' && typeof files.csv === 'string'
						? files.csv
						: null;
				this.datasheetStatus = 'ready';
			})
			.catch(() => {
				if (current()) this.datasheetStatus = 'error';
			});
	}

	private retireDatasheet(): void {
		this.datasheetSeq++;
		this.datasheetOwner = null;
		this.datasheetInvoker = null;
		this.datasheetContent = null;
		this.datasheetSourceUrl = null;
		this.datasheetStatus = 'loading';
	}

	private handleDatasheetClose(): void {
		this.retireDatasheet();
	}

	private handleDatasheetRetry(seq: number): void {
		const owner = this.datasheetOwner;
		if (
			this.datasheetStatus === 'error' &&
			seq === this.datasheetSeq &&
			owner &&
			this.isDatasheetOwnerCurrent(owner)
		) {
			this.loadDatasheet(owner);
		}
	}

	private handlePreviewRangeChange(e: CustomEvent<VirtualTableRange>): void {
		const datasetId = this.appStateController.value.dataset?.id;
		if (datasetId) {
			void loadPreviewRows(datasetId, e.detail.startIndex, e.detail.limit);
		}
	}

	private handlePreviewColumnSelect(e: CustomEvent<{ column: string }>): void {
		setSelectedColumn(e.detail.column);
	}

	private handleColumnDetailsClose(): void {
		const prev = this.appStateController.value.data.selectedColumn;
		setSelectedColumn(null);
		if (prev && this.previewEl) {
			this.previewEl.focusColumn(prev);
		}
	}

	private handlePreviewRetry(): void {
		const datasetId = this.appStateController.value.dataset?.id;
		if (!datasetId) return;
		void loadDatasetResources(datasetId);
		void loadPreviewRows(datasetId, this.previewController.value.startIndex, 50);
	}

	private handleChangeDatasetRequest(e: Event): void {
		const state = this.appStateController.value;
		if (!state.dataset) return;
		this.changeIdentity = { datasetId: state.dataset.id, target: state.target };
		this.changeDatasetInvoker = (e.target as HTMLElement) ?? null;
		this.changeDatasetOpen = true;
		this.changeDatasetError = null;
	}

	private handleChangeDatasetCancel(): void {
		if (this.changeDatasetBusy || this.changeDatasetPending) return;
		this.changeDatasetOpen = false;
		this.changeDatasetError = null;
		this.changeIdentity = null;
		if (this.changeDatasetInvoker) {
			this.changeDatasetInvoker.focus();
		}
	}

	private handleChangeDatasetDialogNativeClose(event: Event): void {
		if (event.type === 'cancel' && (this.changeDatasetBusy || this.changeDatasetPending)) {
			event.preventDefault();
			return;
		}
		this.changeDatasetOpen = false;
	}

	private async handleChangeDatasetConfirm(): Promise<void> {
		if (this.changeDatasetBusy || !this.changeIdentity) return;
		this.changeDatasetBusy = true;
		this.changeDatasetError = null;
		try {
			const result = this.changeDatasetPending
				? await getTrainingService().retry()
				: await changeDataset(this.changeIdentity.datasetId, this.changeIdentity.target);
			if (result.ok) {
				this.changeDatasetOpen = false;
				this.changeDatasetPending = false;
				this.changeIdentity = null;
				clearDatasetResources();
			} else {
				const labels = this.changeMessagesController.value;
				this.changeDatasetPending ||= result.pending === 'discard';
				this.changeDatasetError = this.changeDatasetPending
					? labels.pending
					: result.code === 'remote-training'
						? labels.remote
						: result.code === 'busy'
							? labels.busy
							: labels.failed;
			}
		} finally {
			this.changeDatasetBusy = false;
		}
	}

	private renderDatasheetDialog(): TemplateResult {
		const seq = this.datasheetSeq;
		const messages = this.datasheetMessagesController.value;
		const sentence = messages.remoteNotice({ source: DATASHEET_SOURCE_MARKER });
		const parts = sentence.split(DATASHEET_SOURCE_MARKER);
		const labels: DatasheetDialogLabels = {
			retry: messages.retry,
			remoteOfflineNote: messages.remoteOfflineNote
		};
		if (parts.length === 2) {
			labels.remoteNoticeBefore = parts[0];
			labels.remoteNoticeAfter = parts[1];
		}
		return html`<app-datasheet-dialog
			?open=${this.datasheetOwner !== null}
			.invoker=${this.datasheetInvoker}
			.heading=${this.datasheetHeading}
			.content=${this.datasheetContent}
			.remoteSourceUrl=${this.datasheetSourceUrl}
			.offline=${!this.online.value}
			.status=${this.datasheetStatus}
			.labels=${labels}
			close-label="Close modal"
			@app-datasheet-dialog-close=${this.handleDatasheetClose}
			@app-datasheet-dialog-retry=${() =>
				this.handleDatasheetRetry(seq)}></app-datasheet-dialog>`;
	}

	/** Preview labels for the active locale; the same object while nothing changes. */
	private previewLabels(): PreviewLabels {
		const messages = previewMessages.get();
		const format = $format.get();
		if (
			this.previewLabelCache?.messages === messages &&
			this.previewLabelCache.format === format
		) {
			return this.previewLabelCache.labels;
		}
		const count = (value: number) => format.number(value, { useGrouping: true });
		const labels: PreviewLabels = {
			heading: (name) => messages.heading({ name }),
			datasheet: messages.datasheet,
			changeDataset: messages.changeDataset,
			loadingDescription: messages.loadingDescription,
			rowsColumns: (rows, columns) =>
				messages.rowsColumns({ rows: count(rows), columns: count(columns) }),
			rowLimitNotice: (limit, total) =>
				messages.rowLimitNotice({ limit: count(limit), total: count(total) }),
			empty: messages.empty,
			retry: messages.retry,
			errorMessage: messages.errorMessage,
			unsupported: messages.unsupported,
			progressLabel: messages.progressLabel
		};
		this.previewLabelCache = { messages, format, labels };
		return labels;
	}

	/** Table columns for the loaded metadata; rebuilt only when their inputs change. */
	private previewColumns(
		metadata: DatasetMetadata | null,
		descriptor: SampleDatasetGuidance | null
	): readonly VirtualTableColumn[] {
		const format = $format.get();
		const cache = this.columnCache;
		if (
			cache &&
			cache.metadata === metadata &&
			cache.descriptor === descriptor &&
			cache.format === format
		) {
			return cache.columns;
		}
		const formatNumber = numberFormatter();
		const columns = metadata
			? buildPreviewColumns(metadata.columns, descriptor?.columns ?? [], (value, column) =>
					formatPreviewValue(value, column, formatNumber)
				)
			: [];
		this.columnCache = { metadata, descriptor, format, columns };
		return columns;
	}

	private renderSelectionMode(): TemplateResult {
		const loadState = this.loadController.value;
		const { showLoadAlert } = selectDataViewMode(this.appStateController.value, loadState);
		const remoteOffline =
			loadState.failedAttempt === 'remote-sample' &&
			loadState.errorCode === 'NETWORK_ERROR' &&
			!this.online.value;
		let uploadError: string | null = null;
		if (
			loadState.errorCode &&
			loadState.errorCode !== 'CANCELLED' &&
			loadState.errorStage === 'validating'
		) {
			uploadError =
				INGESTION_ERROR_MESSAGES[loadState.errorCode] ?? INGESTION_ERROR_MESSAGES.UNKNOWN;
		}

		return html`
			<header class="page-header">
				<h1 tabindex="-1">Select Data</h1>
				<p>
					Training an AI model needs data. Get started by choosing one of the sample
					datasets below or uploading your own custom dataset.
				</p>
				<button type="button" class="btn btn-primary" @click=${this.handleUploadClick}>
					Upload Dataset
				</button>
			</header>

			<div class="page-body">
				${showLoadAlert && loadState.errorCode
					? html`<div class="notification notification-alert" role="alert">
							<span class="notification-text"
								>${remoteOffline
									? this.noticeMessagesController.value.offlineDownload
									: (INGESTION_ERROR_MESSAGES[loadState.errorCode] ??
										INGESTION_ERROR_MESSAGES.UNKNOWN)}</span
							>
						</div>`
					: nothing}
				${this.catalogueStatus === 'loading'
					? html`<div class="status-notice">
							<p role="status">Loading sample datasets...</p>
						</div>`
					: nothing}
				${this.catalogueStatus === 'error'
					? html`
							<div class="status-notice" role="alert">
								<p>Could not load sample dataset catalogue.</p>
								<button type="button" class="btn" @click=${this.fetchCatalogue}>
									Retry
								</button>
							</div>
						`
					: nothing}
				${this.catalogueStatus === 'ready' && this.catalogue
					? html`
							<h2 class="visually-hidden">
								${this.noticeMessagesController.value.samples}
							</h2>
							<ul class="cards">
								${this.catalogue.entries.map(
									(entry) => html`
										<li class="card-item">
											<app-dataset-card
												dataset-id=${entry.id}
												name=${entry.name}
												description=${entry.tagline}
												columns=${entry.stats.columnCount}
												rows=${entry.stats.rowCount}
												@app-dataset-select=${this.handleCardSelect}
												@app-dataset-datasheet-open=${this
													.handleCardDatasheet}></app-dataset-card>
										</li>
									`
								)}
							</ul>
						`
					: nothing}
			</div>

			<app-upload-dataset-dialog
				?open=${this.uploadOpen}
				.invoker=${this.uploadInvoker}
				?busy=${loadState.busy}
				.progress=${loadState.progress}
				.error=${uploadError}
				@app-upload-file-select=${this.handleUploadFileSelect}
				@app-upload-cancel=${this.handleUploadCancel}
				@app-upload-close=${this.handleUploadClose}></app-upload-dataset-dialog>
		`;
	}

	/** Progress presentation for the active load, held at its latest values (D19, D20). */
	private loadView(): PreviewLoadView {
		const load = this.loadController.value;
		const kind = this.loadKind;
		const initial: IngestionProgress = {
			phase: kind === 'sample' ? 'download' : 'parse',
			bytesProcessed: 0,
			totalBytes: null,
			rowsProcessed: 0,
			totalRows: null
		};
		const view = toLoadProgressView(load.progress ?? initial, kind);
		const format = $format.get();
		return {
			phaseLabel: INGESTION_PHASE_LABELS[view.phase],
			step: previewMessages.get().step({
				step: format.number(view.stepIndex),
				total: format.number(view.stepCount)
			}),
			value: view.value,
			max: view.max
		};
	}

	private renderPreviewMode(): TemplateResult {
		const appState = this.appStateController.value;
		const resources = this.resourcesController.value;
		const previewState = this.previewController.value;
		const load = this.loadController.value;
		const dataset = appState.dataset;
		const loading = load.stage === 'ingesting';
		// Resources of another (or no) dataset are never shown for the active one.
		const current = dataset !== null && resources.datasetId === dataset.id;
		const metadata = current ? resources.metadata : null;
		const descriptor = current ? resources.descriptor : null;

		const columns = metadata?.columns ?? [];
		const formattedRows = formatPreviewRows(previewState.rows, columns);
		const previewWindow: VirtualTableWindow = {
			startIndex: previewState.startIndex,
			rows: formattedRows
		};

		const selectedColumnName = appState.data.selectedColumn;
		const selectedColumnStats = selectedColumnName
			? (columns.find((c) => c.name === selectedColumnName) ?? null)
			: null;
		const selectedColumnDescriptor = descriptor?.columns.find(
			(column) => column.name === selectedColumnName
		);

		const failure = current ? resources.error || previewState.error : null;
		const route = this.route.value;
		const messages = previewMessages.get();
		const loadView = loading ? this.loadView() : null;
		const statusMessage = loadView
			? `${loadView.phaseLabel}. ${loadView.step}`
			: this.loadedMessage || (metadata === null && !failure ? messages.preparing : '');

		return html`
			<app-dataset-preview
				.metadata=${metadata}
				.datasetName=${loading ? load.name || dataset?.name || '' : (dataset?.name ?? '')}
				.rowCount=${dataset?.rowCount ?? 0}
				.columnCount=${dataset?.columns.length ?? 0}
				.columns=${this.previewColumns(metadata, descriptor)}
				.window=${previewWindow}
				.labels=${this.previewLabels()}
				.loadView=${loadView}
				.statusMessage=${statusMessage}
				.datasheetAvailable=${!loading && Boolean(dataset?.sampleId)}
				?loading=${resources.status === 'loading' || previewState.status === 'loading'}
				.error=${failure}
				@app-preview-range-change=${this.handlePreviewRangeChange}
				@app-preview-column-select=${this.handlePreviewColumnSelect}
				@app-preview-change-dataset=${this.handleChangeDatasetRequest}
				@app-dataset-preview-datasheet=${this.handlePreviewDatasheet}
				@app-preview-retry=${this.handlePreviewRetry}></app-dataset-preview>

			<app-column-details
				.column=${selectedColumnStats}
				.authoredColumnRole=${selectedColumnDescriptor?.role}
				.displayName=${selectedColumnDescriptor?.displayName ?? ''}
				.description=${selectedColumnDescriptor?.description ?? ''}
				.helpHref=${HELP_ROUTES.inspectData}
				.helpDescription=${this.columnHelp.value.description}
				.helpOverlayOpen=${route.kind === 'reserved' && isHelpPath(route.path)}
				.labels=${this.columnMessagesController.value}
				.rowCount=${metadata?.rowCount ?? 0}
				@app-column-details-close=${this.handleColumnDetailsClose}></app-column-details>

			<dialog
				class="confirm-dialog change-dataset-modal"
				aria-labelledby="change-dataset-title"
				closedby=${this.changeDatasetBusy || this.changeDatasetPending
					? 'none'
					: 'closerequest'}
				@cancel=${this.handleChangeDatasetDialogNativeClose}
				@close=${this.handleChangeDatasetDialogNativeClose}>
				<div class="confirm-header">
					<h2 id="change-dataset-title">Change Dataset</h2>
				</div>
				<div class="confirm-body">
					<p>
						Are you sure you want to change the dataset? Any configured target or models
						will be discarded.
					</p>
					${this.changeDatasetError
						? html`<p role="alert">${this.changeDatasetError}</p>`
						: nothing}
				</div>
				<div class="confirm-footer">
					<button
						type="button"
						class="btn"
						?disabled=${this.changeDatasetBusy || this.changeDatasetPending}
						@click=${this.handleChangeDatasetCancel}>
						Cancel
					</button>
					<button
						type="button"
						class="btn btn-primary"
						?disabled=${this.changeDatasetBusy}
						@click=${this.handleChangeDatasetConfirm}>
						${this.changeDatasetPending
							? this.changeMessagesController.value.retry
							: this.changeDatasetBusy
								? this.changeMessagesController.value.changing
								: this.changeMessagesController.value.change}
					</button>
				</div>
			</dialog>
		`;
	}

	override render(): TemplateResult {
		const { mode } = selectDataViewMode(
			this.appStateController.value,
			this.loadController.value
		);
		return html`
			${mode === 'preview' ? this.renderPreviewMode() : this.renderSelectionMode()}
			${this.renderDatasheetDialog()}
		`;
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-data-view': AppDataView;
	}
}
