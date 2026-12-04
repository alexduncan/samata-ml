import { expect, test } from '@playwright/test';
import { dismissWelcomeModal } from './journeys/helpers';
import { waitForPublishedPreview } from './helpers/dataset-ready';
import { expectReservedModalClosed } from './helpers/e2e-settlement';

test.describe('Target Selection & Confirmation (TARG-E2E-1 .. TARG-E2E-3)', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/data');
		await dismissWelcomeModal(page);
	});

	test('HEP-GUIDE-1 / DOC-NAV-6: Target Help previews on hover and opens its article on click', async ({
		page
	}) => {
		await page
			.locator('app-dataset-card[dataset-id="iris"]')
			.getByRole('button', { name: 'Load Dataset' })
			.click();
		await waitForPublishedPreview(page);
		await page.locator('app-sidebar a[href="/target"]').click();
		const view = page.locator('app-target-view');
		await expect(view.getByTestId('target-ready')).toBeVisible();
		const link = view.getByRole('link', { name: 'learn more...' });
		const requests: string[] = [];
		page.on('request', (request) => {
			const pathname = new URL(request.url()).pathname;
			if (pathname.startsWith('/content/en/help/')) requests.push(pathname);
		});
		const modal = page.locator('app-content-modal dialog');
		await link.hover();
		await expect(view.getByRole('tooltip')).toBeVisible();
		await expect(link).toHaveAccessibleDescription(
			'Choose the column that contains the answers you want your model to predict.'
		);
		await expect(page).toHaveURL('/target');
		await expect(modal).toBeHidden();
		expect(requests).toEqual([]);

		await link.click();
		await expect(page).toHaveURL('/help/set-target');
		await expect(modal).toHaveAccessibleName('Choose a target');
		await expect(view.getByRole('tooltip')).toBeHidden();
		await modal.getByRole('button', { name: 'Close' }).click();
		await expectReservedModalClosed(page, modal, '/target');
		await expect(link).toBeFocused();
	});

	test('TIP-07: Target Help stays adjacent to its link in sticky and short viewports', async ({
		page
	}) => {
		await page.setViewportSize({ width: 425, height: 800 });
		await page
			.locator('app-dataset-card[dataset-id="iris"]')
			.getByRole('button', { name: 'Load Dataset' })
			.click();
		await waitForPublishedPreview(page);
		await page.locator('app-sidebar a[href="/target"]').click();
		const view = page.locator('app-target-view');
		await view.getByRole('button', { name: 'Set as Target: class', exact: true }).click();
		const header = view.locator('.page-header');
		const link = header.getByRole('link', { name: 'learn more...' });
		const tooltip = header.getByRole('tooltip');
		const next = header.getByRole('link', { name: 'Train Models' });
		await expect(next).toBeVisible();
		await page.addStyleTag({ content: 'main { min-block-size: 1800px; }' });
		await page.evaluate(() => window.scrollTo(0, 700));
		await page.clock.install();

		for (const { height, position } of [
			{ height: 800, position: 'sticky' },
			{ height: 400, position: 'relative' }
		]) {
			await page.setViewportSize({ width: 425, height });
			await expect(header).toHaveCSS('position', position);
			await expect(header).toHaveCSS('backdrop-filter', 'none');
			await link.hover();
			await expect(tooltip).toBeVisible();
			await expect
				.poll(async () => {
					const a = await link.boundingBox();
					const b = await tooltip.boundingBox();
					if (!a || !b) return false;
					const gap = Math.max(a.y - (b.y + b.height), b.y - (a.y + a.height));
					return (
						b.x >= 0 &&
						b.x + b.width <= 426 &&
						b.y >= 0 &&
						b.y + b.height <= height + 1 &&
						gap >= 0 &&
						gap <= 12
					);
				})
				.toBe(true);
			const tooltipBox = (await tooltip.boundingBox())!;
			await page.mouse.move(
				tooltipBox.x + tooltipBox.width / 2,
				tooltipBox.y + tooltipBox.height / 2
			);
			await page.clock.fastForward(150);
			await expect(tooltip).toBeVisible();
			await page.keyboard.press('Escape');
			await expect(tooltip).toBeHidden();
			await page.mouse.move(0, 0);
			await next.click({ trial: true, timeout: 5000 });
		}
	});

	test('TARGET-UI-2: curated display and raw names use native row headers without duplication', async ({
		page
	}) => {
		await page
			.locator('app-dataset-card[dataset-id="breast-cancer-wisconsin"]')
			.getByRole('button', { name: 'Load Dataset' })
			.click();
		await waitForPublishedPreview(page);
		await page.locator('app-sidebar a[href="/target"]').click();
		const table = page.locator('app-target-view').getByRole('table');
		const specimen = table.getByRole('rowheader', { name: 'Specimen ID ID', exact: true });
		await expect(specimen).toHaveAttribute('scope', 'row');
		await expect(specimen.locator('strong')).toHaveText('Specimen ID');
		await expect(specimen).toHaveCSS('font-weight', '400');
		await expect(specimen).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
		const equal = table.getByRole('rowheader', { name: 'Diagnosis', exact: true });
		await expect(equal).toHaveText('Diagnosis');
		await expect(equal.locator('strong')).toHaveText('Diagnosis');
	});

	test('TARGET-UI-3: centred compact actions remain selectable and then become current', async ({
		page
	}) => {
		await page
			.locator('app-dataset-card[dataset-id="iris"]')
			.getByRole('button', { name: 'Load Dataset' })
			.click();
		await waitForPublishedPreview(page);
		await page.locator('app-sidebar a[href="/target"]').click();
		const table = page.locator('app-target-view').getByRole('table');
		const action = table.getByRole('columnheader', { name: 'Action' });
		const cell = table
			.getByRole('row')
			.filter({ has: page.getByRole('rowheader', { name: /\bclass$/i }) })
			.locator('td.target-action');
		const button = cell.getByRole('button', { name: 'Set as Target: class', exact: true });
		await expect(action).toHaveCSS('text-align', 'center');
		await expect(cell).toHaveCSS('text-align', 'center');
		await expect(button).toHaveClass(/\bbtn-small\b/);
		await expect(button).toHaveCSS('font-size', '14px');
		const size = (await button.boundingBox())!;
		expect(size.height).toBeGreaterThanOrEqual(24);
		expect(size.width).toBeGreaterThanOrEqual(24);
		await button.focus();
		await button.press('Enter');
		const current = cell.getByRole('button', { name: 'Current Target' });
		await expect(current).toBeDisabled();
		await expect(current).toHaveClass(/\bbtn-small\b/);
		await expect(current).toHaveCSS('font-size', '14px');
	});

	test('TARGET-UI-4: single and grouped note lists use small text and locale grouping', async ({
		page
	}) => {
		await page.getByRole('button', { name: 'Upload Dataset', exact: true }).click();
		await page.locator('app-upload-dataset-dialog input[type=file]').setInputFiles({
			name: 'grouped-target-notes.csv',
			mimeType: 'text/csv',
			buffer: Buffer.from(
				'record,comment,outcome\n20,some text,red\n24,another comment,blue\n28,other text,red\n32,another example,blue\n'
			)
		});
		await waitForPublishedPreview(page);
		await page.locator('app-sidebar a[href="/target"]').click();
		const table = page.locator('app-target-view').getByRole('table');
		const record = table.getByRole('rowheader', { name: 'record', exact: true });
		await expect(record).toHaveText('record');
		await expect(record.locator('strong')).toHaveText('record');
		await page.evaluate(() => {
			const resources = window.__datasetResources!.get();
			const metadata = structuredClone(resources.metadata!);
			const stat = metadata.columns.find((column) => column.name === 'record')!;
			stat.missingCount = 1000;
			stat.invalidCount = 234;
			window.__datasetResources!.set({ ...resources, metadata });
		});
		await expect(record.locator('..').locator('li > small')).toHaveText([
			'This column may identify individual records.',
			'1,234 missing or invalid values.'
		]);
		const comment = table.getByRole('rowheader', { name: 'comment', exact: true });
		await expect(comment.locator('..').locator('span > small')).toHaveText(
			'Text columns cannot be targets.'
		);
	});

	test('ROLE-UI-2: Wisconsin ID remains selectable with an identifier advisory', async ({
		page
	}) => {
		await page
			.locator('app-dataset-card[dataset-id="breast-cancer-wisconsin"]')
			.getByRole('button', { name: 'Load Dataset' })
			.click();
		await waitForPublishedPreview(page);
		await page.locator('app-sidebar a[href="/target"]').click();
		const button = page.locator('app-target-view').getByRole('button', {
			name: 'Set as Target: ID',
			exact: true
		});
		await expect(button).toBeEnabled();
		await expect(button.locator('xpath=ancestor::tr')).toContainText('Numeric');
		await expect(button.locator('xpath=ancestor::tr')).toContainText(
			'This column may identify individual records.'
		);
	});

	test('ROLE-UI-2: uploaded identifiers keep the original blocked reason first', async ({
		page
	}) => {
		await page.getByRole('button', { name: 'Upload Dataset', exact: true }).click();
		await page.locator('app-upload-dataset-dialog input[type=file]').setInputFiles({
			name: 'target-identifier.csv',
			mimeType: 'text/csv',
			buffer: Buffer.from(
				'reference,fixed,label\nkey-a,10,red\nkey-b,10,blue\nkey-c,10,red\nkey-d,10,blue\n'
			)
		});
		await waitForPublishedPreview(page);
		await page.locator('app-sidebar a[href="/target"]').click();
		const view = page.locator('app-target-view');
		const blocked = view.getByRole('row').filter({
			has: page.getByRole('rowheader', { name: 'reference', exact: true })
		});
		await expect(
			blocked.getByRole('button', { name: 'Set as Target: reference' })
		).toBeDisabled();
		await expect(blocked.getByRole('listitem')).toHaveText([
			'Text columns cannot be targets.',
			'This column may identify individual records.'
		]);
		await page.evaluate(() => {
			const resources = window.__datasetResources!.get();
			const metadata = structuredClone(resources.metadata!);
			metadata.columns.find((column) => column.name === 'fixed')!.role = 'identifier';
			window.__datasetResources!.set({ ...resources, metadata });
		});
		const constant = view.getByRole('row').filter({
			has: page.getByRole('rowheader', { name: 'fixed', exact: true })
		});
		await expect(constant.getByRole('button', { name: 'Set as Target: fixed' })).toBeDisabled();
		await expect(constant.getByRole('listitem')).toHaveText([
			'Only one value is present.',
			'This column may identify individual records.'
		]);
	});

	test('TARG-E2E-1 / ADV-TABLE-1: ready table has native headers and keyboard-reachable actions after Retry', async ({
		page,
		browserName
	}, testInfo) => {
		// 1. Blocked view when no dataset is loaded
		await page.goto('/target');
		const targetView = page.locator('app-target-view');
		await expect(targetView).toBeVisible();

		const blockedSection = targetView.locator('[data-testid="target-blocked"]');
		await expect(blockedSection).toBeVisible();
		await expect(blockedSection.locator('.notification.notification-alert')).toContainText(
			'Load a dataset before choosing a target.'
		);
		const loadDataLink = blockedSection.locator('a[href="/data"]');
		await expect(loadDataLink).toBeVisible();

		// No table actions exist in blocked view
		await expect(targetView.locator('table')).toHaveCount(0);

		// 2. Load Iris dataset from /data
		await page.goto('/data');
		const irisCard = page.locator('app-dataset-card[dataset-id="iris"]');
		await irisCard.waitFor({ state: 'visible', timeout: 5000 });
		await irisCard.locator('button.btn-primary').click();

		await waitForPublishedPreview(page);
		const preview = page.locator('app-dataset-preview');

		// 3. Navigate to /target -> ready state
		await page.locator('app-sidebar a[href="/target"]').click();
		await expect(page).toHaveURL(/\/target/);

		const readySection = targetView.locator('[data-testid="target-ready"]');
		await expect(readySection).toBeVisible({ timeout: 10000 });

		const table = readySection.getByRole('table', {
			name: 'Iris Flower Species target candidates'
		});
		await expect(table).toBeVisible();
		await expect(table.locator('caption')).toContainText(
			'Iris Flower Species target candidates'
		);

		// Verify table header columns
		const headers = table.getByRole('columnheader');
		await expect(headers).toHaveText(['Column Name', 'Type', 'Notes', 'Action']);
		await expect(table.locator('thead')).toHaveCSS('background-color', 'rgb(238, 235, 233)');
		for (const header of await headers.all()) {
			await expect(header).toHaveAttribute('scope', 'col');
			await expect(header).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
		}

		// 4. Test Error & Retry state
		await page.evaluate(() => {
			const currentDatasetId = window.__appState?.get().dataset?.id ?? 'iris';
			window.__datasetResources?.set({
				datasetId: currentDatasetId,
				status: 'error',
				metadata: null,
				descriptor: null,
				error: 'Simulated connection failure'
			});
		});

		const errorSection = targetView.locator('[data-testid="target-error"]');
		await expect(errorSection).toBeVisible();
		await expect(errorSection.locator('p[role="alert"]')).toContainText(
			'Column information could not be loaded.'
		);

		const retryBtn = errorSection.locator('button:has-text("Retry")');
		await expect(retryBtn).toBeVisible();
		await retryBtn.click();

		// Succeeded retry restores ready state
		await expect(readySection).toBeVisible({ timeout: 10000 });
		await expect(targetView.locator('table.table')).toBeVisible();

		await page.setViewportSize({ width: 320, height: 540 });
		await page.evaluate(() => (document.documentElement.dir = 'rtl'));
		const scrollport = readySection.locator('.table-scroll-container');
		const action = table.getByRole('button', { name: 'Set as Target: class', exact: true });
		await expect(action).toBeEnabled();
		await expect(scrollport).toHaveCSS('direction', 'rtl');
		expect(
			await scrollport.evaluate((node) => node.scrollWidth - node.clientWidth)
		).toBeGreaterThan(0);
		const visible = (await scrollport.boundingBox())!;
		const before = (await action.boundingBox())!;
		expect(before.x).toBeLessThan(visible.x);
		await targetView.getByRole('heading', { level: 1 }).focus();
		const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
		for (let attempt = 0; attempt < 20; attempt++) {
			await page.keyboard.press(tab);
			if (await action.evaluate((node) => node.matches(':focus'))) break;
		}
		await expect(action).toBeFocused();
		await expect
			.poll(async () => {
				const after = (await action.boundingBox())!;
				return after.x >= visible.x && after.x + after.width <= visible.x + visible.width;
			})
			.toBe(true);
		await testInfo.attach('target-horizontal-bounds.json', {
			body: JSON.stringify({ visible, before, after: await action.boundingBox() }, null, 2),
			contentType: 'application/json'
		});
		expect(
			await page.locator('html').evaluate((node) => node.scrollWidth - node.clientWidth)
		).toBeLessThanOrEqual(1);
	});

	test('TARG-E2E-2: selecting eligible target persists, current selection is a no-op; ineligible disabled with exact notes', async ({
		page
	}) => {
		// Load Iris dataset
		const irisCard = page.locator('app-dataset-card[dataset-id="iris"]');
		await irisCard.waitFor({ state: 'visible', timeout: 5000 });
		await irisCard.locator('button.btn-primary').click();

		await waitForPublishedPreview(page);

		// Navigate to /target
		await page.locator('app-sidebar a[href="/target"]').click();
		const targetView = page.locator('app-target-view');
		await expect(targetView.locator('[data-testid="target-ready"]')).toBeVisible({
			timeout: 10000
		});

		// Inspect rows (Iris target column is "class")
		const classRow = targetView.locator('tbody tr:has(th:has-text("class"))');
		await expect(classRow).toBeVisible();
		await expect(classRow.locator('td').nth(0)).toContainText('Categorical');
		await expect(classRow.locator('td').nth(1)).toContainText('Suggested target');

		const classBtn = classRow.locator('button');
		await expect(classBtn).toHaveAttribute('aria-label', 'Set as Target: class');
		await expect(classBtn).toHaveText('Set as Target');
		await expect(classBtn).toBeEnabled();

		// Select class as target
		await classBtn.click();

		// Class button becomes Current Target and disabled
		await expect(classBtn).toHaveText('Current Target');
		await expect(classBtn).toBeDisabled();

		// Header displays Train Models continuation link
		const continueLink = targetView.locator('header a[href="/models"]');
		await expect(continueLink).toBeVisible();

		// Selecting current target again is a no-op
		await classBtn.click({ force: true });
		await expect(targetView.locator('dialog.confirm-dialog')).not.toBeVisible();
		await expect(classBtn).toHaveText('Current Target');

		// Reload page and verify target selection survived in state
		await page.reload();
		await expect(targetView.locator('[data-testid="target-ready"]')).toBeVisible({
			timeout: 10000
		});
		const reloadedClassRow = targetView.locator('tbody tr:has(th:has-text("class"))');
		await expect(reloadedClassRow.locator('button')).toHaveText('Current Target');
		await expect(reloadedClassRow.locator('button')).toBeDisabled();
	});

	test('TARG-E2E-3: cancel/Esc keeps models/focus, confirm discards any existing model, dataset change while modal open cancels safely', async ({
		page
	}) => {
		const diagnostics: string[] = [];
		page.on('console', (message) => {
			if (message.text().includes('Autofocus processing was blocked')) {
				diagnostics.push(message.text());
			}
		});
		// Load Iris dataset
		const irisCard = page.locator('app-dataset-card[dataset-id="iris"]');
		await irisCard.waitFor({ state: 'visible', timeout: 5000 });
		await irisCard.locator('button.btn-primary').click();

		await waitForPublishedPreview(page);

		// Go to /target and select class
		await page.locator('app-sidebar a[href="/target"]').click();
		const targetView = page.locator('app-target-view');
		await expect(targetView.locator('[data-testid="target-ready"]')).toBeVisible({
			timeout: 10000
		});

		const classRow = targetView.locator('tbody tr:has(th:has-text("class"))');
		await classRow.locator('button').click();
		await expect(classRow.locator('button')).toHaveText('Current Target');

		// Create a model in app state
		await page.evaluate(() => {
			const s = window.__appState!.get();
			window.__appState!.set({
				...s,
				models: [
					{
						num: 1,
						createdAt: Date.now(),
						status: 'draft',
						completedSteps: [],
						modelId: null,
						features: ['sepal length'],
						modelOptions: {},
						hyperparameters: { mode: 'manual', values: {} },
						multiclass: null,
						trainingSetup: null,
						progress: null,
						resultRevision: null,
						error: null,
						timings: null,
						durationMs: null,
						metrics: null,
						ui: {}
					}
				]
			});
		});

		// Verify model reset warning notification is displayed
		const warningNotification = targetView.locator('.notification.notification-alert').first();
		await expect(warningNotification).toContainText(
			'Changing the target will reset all existing models.'
		);

		// Click a different column (sepal length)
		const sepalLengthRow = targetView.locator('tbody tr:has(th:has-text("sepal length"))');
		const sepalLengthBtn = sepalLengthRow.locator('button');
		await sepalLengthBtn.click();

		// Confirmation dialog opens
		const dialog = targetView.locator('dialog.confirm-dialog');
		await expect(dialog).toBeVisible();
		await expect(dialog.locator('h2#confirm-target-title')).toHaveText('Change Target');
		await expect(dialog.locator('.confirm-body')).toContainText(
			'Confirmation: discard all models and set sepal length as the target?'
		);
		await expect(dialog.locator('.confirm-body .notification-alert')).toHaveCount(0);

		// Cancel button is autofocused
		const cancelBtn = dialog.locator('button:has-text("Cancel")');
		await expect(cancelBtn).toBeFocused();
		await page.mouse.click(2, 2);
		await expect(dialog).toBeVisible();

		// Press Escape to dismiss
		await page.keyboard.press('Escape');
		await expect(dialog).not.toBeVisible();

		// Focus is restored to the invoker button
		await expect(sepalLengthBtn).toBeFocused();
		expect(diagnostics).toEqual([]);

		// State unchanged: class is still current target, model count is still 1
		await expect(classRow.locator('button')).toHaveText('Current Target');
		const modelCountBefore = await page.evaluate(() => {
			return window.__appState!.get().models.length;
		});
		expect(modelCountBefore).toBe(1);

		// Open dialog again and click Change Target
		await sepalLengthBtn.click();
		await expect(dialog).toBeVisible();

		const confirmBtn = dialog.locator('button.btn-primary:has-text("Change Target")');
		await confirmBtn.click();
		await expect(dialog).not.toBeVisible();

		// Sepal length is now current target
		await expect(sepalLengthRow.locator('button')).toHaveText('Current Target');
		await expect(sepalLengthRow.locator('button')).toBeDisabled();
		await expect(classRow.locator('button')).toHaveText('Set as Target');

		// Models were discarded
		const modelCountAfter = await page.evaluate(() => {
			return window.__appState!.get().models.length;
		});
		expect(modelCountAfter).toBe(0);

		// Test dataset change while modal is open:
		// 1. Create a model
		await page.evaluate(() => {
			const s = window.__appState!.get();
			window.__appState!.set({
				...s,
				models: [
					{
						num: 1,
						createdAt: Date.now(),
						status: 'draft',
						completedSteps: [],
						modelId: null,
						features: ['sepal width'],
						modelOptions: {},
						hyperparameters: { mode: 'manual', values: {} },
						multiclass: null,
						trainingSetup: null,
						progress: null,
						resultRevision: null,
						error: null,
						timings: null,
						durationMs: null,
						metrics: null,
						ui: {}
					}
				]
			});
		});

		// 2. Open dialog for petal length
		const petalLengthRow = targetView.locator('tbody tr:has(th:has-text("petal length"))');
		await petalLengthRow.locator('button').click();
		await expect(dialog).toBeVisible();

		// 3. Dataset changes while modal is open
		await page.evaluate(() => {
			const s = window.__appState!.get();
			window.__appState!.set({
				...s,
				dataset: {
					id: 'other-dataset',
					name: 'Other Dataset',
					source: 'sample',
					rowCount: 5,
					columns: [
						{ name: 'col_a', type: 'numeric', missingCount: 0 },
						{ name: 'col_b', type: 'numeric', missingCount: 0 }
					]
				}
			});
		});

		// Modal closes safely
		await expect(dialog).not.toBeVisible();
		const currentTarget = await page.evaluate(() => {
			return window.__appState!.get().target;
		});
		expect(currentTarget).toBe('sepal length');
	});
});
