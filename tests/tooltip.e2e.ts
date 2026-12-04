import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { DIST_URL } from '../scripts/ports';
import { helpLinkStyles } from '../src/styles/help-link.styles';
import { openSetup } from './fixtures/training/browser';
import { expectFixturePage, mockReservedPages } from './helpers/content-fixtures';
import { expectReservedModalClosed } from './helpers/e2e-settlement';
import { bundleResultsFixture, type ResultsFixtureBundle } from './helpers/mount-results-fixture';

const exactValue = '3.187526 percentage points';
const definition = 'The share of actual positive cases that the model identified.';
let bundle: ResultsFixtureBundle;

test.beforeAll(() => {
	bundle = bundleResultsFixture('tests/fixtures/tooltip.browser.ts');
});

test.afterAll(() => {
	bundle.dispose();
});

async function mount(
	page: Page,
	markup: string,
	rules = '',
	prepare?: () => Promise<unknown>
): Promise<void> {
	await page.setContent(`<!doctype html>
		<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1">
		<title>Tooltip fixture</title><style>${readFileSync('css/root.css', 'utf8')}
			body { margin: 0.5rem; font-family: var(--font-sans); }
			${rules}
		</style></head><body>${markup}</body></html>`);
	await prepare?.();
	await page.addScriptTag({ type: 'module', content: bundle.source });
	await page.waitForFunction(() => {
		const tooltips = Array.from(document.querySelectorAll('ui-tooltip'));
		return (
			tooltips.length > 0 &&
			tooltips.every((tooltip) => tooltip.shadowRoot?.querySelector('slot'))
		);
	});
}

function helpLink(light = false): string {
	return `<p id="context">Classification metric</p>
		<ui-tooltip>
			<a class="help-tip" href="#article" aria-describedby="context definition">Recall</a>
			<span class="${light ? 'help-tooltip' : ''}" slot="tooltip" id="definition" role="tooltip">${definition}</span>
		</ui-tooltip>
		<button type="button">Continue</button>
		<p id="article">Recall article</p>`;
}

function metric(id = 'exact', text = exactValue): string {
	return `<ui-tooltip>
		<span tabindex="0" data-tooltip-touch aria-describedby="${id}">3.19 pp</span>
		<span slot="tooltip" id="${id}" role="tooltip">${text}</span>
	</ui-tooltip>`;
}

test('TIP-06: Help and exact values use their own colours and share surface geometry', async ({
	page,
	browserName
}) => {
	await mount(page, `${helpLink(true)}${metric()}`, helpLinkStyles.cssText);
	const link = page.getByRole('link', { name: 'Recall' });
	const helpTip = page.locator('#definition');
	const valueTip = page.locator('#exact');
	await expect(link).toHaveCSS('border-block-end-style', 'dotted');
	await link.hover();
	await expect(link).toHaveCSS('border-block-end-style', 'solid');
	await expect(link).toHaveCSS('color', 'rgb(29, 78, 216)');
	await expect(helpTip).toBeVisible();
	await expect(helpTip).toHaveCSS('background-color', 'rgb(255, 255, 255)');
	await expect(helpTip).toHaveCSS('color', 'rgb(15, 23, 42)');
	const surface = await helpTip.evaluate((element) => {
		const style = getComputedStyle(element);
		return {
			padding: style.padding,
			borderRadius: style.borderRadius,
			boxShadow: style.boxShadow
		};
	});

	await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
	await expect(link).toBeFocused();
	await expect(link).toHaveCSS('outline-style', 'solid');
	await page.getByText('3.19 pp', { exact: true }).hover();
	await expect(valueTip).toBeVisible();
	await expect(valueTip).toHaveCSS('background-color', 'rgb(15, 23, 42)');
	await expect(valueTip).toHaveCSS('color', 'rgb(255, 255, 255)');
	await expect(valueTip).toHaveCSS('padding', surface.padding);
	await expect(valueTip).toHaveCSS('border-radius', surface.borderRadius);
	await expect(valueTip).toHaveCSS('box-shadow', surface.boxShadow);
});

test('TIP-06: the light Help surface retains a border and readable text in forced colours', async ({
	page,
	browserName
}) => {
	test.skip(browserName !== 'chromium', 'Forced colours are emulated in Chromium');
	await page.emulateMedia({ forcedColors: 'active' });
	await mount(page, helpLink(true), helpLinkStyles.cssText);
	await page.keyboard.press('Tab');
	const tip = page.getByRole('tooltip');
	await expect(tip).toHaveText(definition);
	await expect(page.locator('ui-tooltip .surface')).toHaveCSS('border-top-style', 'solid');
	const foreground = await tip.evaluate((element) => getComputedStyle(element).color);
	const background = await tip.evaluate((element) => getComputedStyle(element).backgroundColor);
	expect(foreground).not.toBe(background);
});

test.describe('Routed contextual Help', () => {
	test.use({ baseURL: DIST_URL, hasTouch: true, serviceWorkers: 'block' });

	test('DOC-NAV-6: keyboard and touch activate the article and preserve a draft', async ({
		page,
		browserName
	}) => {
		await mockReservedPages(page);
		const form = await openSetup(page);
		const headingName = '4. Training Setup What is this?';
		const helpDescription =
			'Learn how One-Shot and Cross-Validation use your data to check model performance.';
		const heading = page.getByRole('heading', { name: headingName, exact: true });
		const section = page.getByRole('region', { name: headingName, exact: true });
		const headingLink = heading.getByRole('link', { name: 'What is this?' });
		const inlineLink = form.getByRole('link', { name: 'Learn more' });
		const strategy = form.getByRole('combobox');
		await strategy.selectOption('nested_cv');
		const folds = form.getByRole('spinbutton');
		await folds.fill('11');
		const initialPath = page.url();
		const modal = page.locator('app-content-modal dialog');
		const helpRequests: string[] = [];
		page.on('request', (request) => {
			const pathname = new URL(request.url()).pathname;
			if (pathname.startsWith('/content/en/help/')) helpRequests.push(pathname);
		});

		await heading.focus();
		await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
		await expect(headingLink).toBeFocused();
		await expect(heading.getByRole('tooltip')).toHaveText(helpDescription);
		await expect(headingLink).toHaveAccessibleDescription(helpDescription);
		await expect(section).toHaveAccessibleName(headingName);
		await expect(heading).toHaveAccessibleName(headingName);
		await expect(strategy).not.toHaveAccessibleDescription(new RegExp(helpDescription));
		await expect(page).toHaveURL(initialPath);
		await expect(modal).toBeHidden();
		expect(helpRequests).toEqual([]);

		await page.keyboard.press('Escape');
		await expect(heading.getByRole('tooltip')).toBeHidden();
		await expect(headingLink).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(page).toHaveURL('/help/training-setup');
		await expectFixturePage(modal, 'training-setup');
		await modal.getByRole('button', { name: 'Close' }).click();
		await expectReservedModalClosed(page, modal, '/models/new');
		await expect(headingLink).toBeFocused();
		await expect(folds).toHaveValue('11');

		await inlineLink.tap();
		await expect(page).toHaveURL('/help/training-setup');
		await expectFixturePage(modal, 'training-setup');
		await modal.getByRole('button', { name: 'Close' }).click();
		await expectReservedModalClosed(page, modal, '/models/new');
		await expect(folds).toHaveValue('11');
	});
});

test('TIP-01 waits for hover intent, preserves hover on the tooltip and dismisses on Escape', async ({
	page,
	browserName
}) => {
	await mount(page, helpLink());
	await page.clock.install();
	const link = page.getByRole('link');
	const tooltip = page.locator('#definition');
	await link.hover();
	await page.clock.fastForward(250);
	await expect(tooltip).toBeHidden();
	await page.mouse.move(300, 10);
	await page.clock.fastForward(500);
	await expect(tooltip).toBeHidden();

	await link.hover();
	await page.clock.fastForward(510);
	await expect(tooltip).toBeVisible();
	const labelBox = (await tooltip.boundingBox())!;
	await page.mouse.move(labelBox.x + labelBox.width / 2, labelBox.y + labelBox.height / 2);
	await page.clock.fastForward(600);
	await expect(tooltip).toBeVisible();

	await link.focus();
	await page.keyboard.press('Escape');
	await expect(tooltip).toBeHidden();
	await expect(link).toBeFocused();
	await link.hover();
	await page.clock.fastForward(700);
	await expect(tooltip).toBeHidden();
	await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
	await page.mouse.move(300, 10);
	await link.hover();
	await page.clock.fastForward(510);
	await expect(tooltip).toBeVisible();
});

test('TIP-02 describes the focused link and preserves Tab and Enter', async ({
	page,
	browserName
}) => {
	await mount(page, helpLink());
	const link = page.getByRole('link', { name: 'Recall' });
	const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
	await expect(link).toHaveAccessibleDescription(`Classification metric ${definition}`);
	await page.keyboard.press(tab);
	await expect(link).toBeFocused();
	await expect(page.getByRole('tooltip')).toHaveText(definition);
	await page.keyboard.press('Escape');
	await expect(link).toBeFocused();
	await expect(page.getByRole('tooltip')).toHaveCount(0);
	await page.keyboard.press(tab);
	await expect(page.getByRole('button', { name: 'Continue' })).toBeFocused();
	await page.keyboard.press(`Shift+${tab}`);
	await expect(page.getByRole('tooltip')).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/#article$/);
	await expect(page.getByRole('tooltip')).toHaveCount(0);
});

test('TIP-02 detects initial focus in a dialog and Escape leaves focus there', async ({ page }) => {
	await mount(page, `<dialog>${helpLink()}</dialog>`, '', async () => {
		await page
			.locator('dialog')
			.evaluate((dialog) => (dialog as HTMLDialogElement).showModal());
		await page.getByRole('link', { name: 'Recall' }).focus();
	});
	const link = page.getByRole('link', { name: 'Recall' });
	await expect(link).toBeFocused();
	await expect(page.getByRole('tooltip')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('tooltip')).toHaveCount(0);
	await expect(page.getByRole('dialog')).toBeVisible();
	await expect(link).toBeFocused();
});

test.describe('touch', () => {
	test.use({ hasTouch: true });

	test('TIP-02 toggles an exact value on tap and keeps native link taps', async ({ page }) => {
		await mount(page, `${metric()} ${helpLink()}`);
		const value = page.getByText('3.19 pp', { exact: true });
		const tooltip = page.locator('#exact');
		await value.tap();
		await expect(tooltip).toBeVisible();
		await value.tap();
		await expect(tooltip).toBeHidden();
		await value.tap();
		await expect(tooltip).toBeVisible();
		await page.getByText('Classification metric').tap();
		await expect(tooltip).toBeHidden();
		await page.getByRole('link', { name: 'Recall' }).tap();
		await expect(page).toHaveURL(/#article$/);
		await expect(page.getByRole('tooltip')).toHaveCount(0);
	});
});

test('TIP-03 keeps a table tooltip outside the scroller and follows its cell', async ({ page }) => {
	await mount(
		page,
		`<div id="scroll"><table><tbody><tr>
			<td>Balanced accuracy</td><td>${metric()}</td><td>Model 3</td>
		</tr></tbody></table></div>`,
		`#scroll { overflow-x: auto; container-type: inline-size; inline-size: 15rem; }
		td { min-inline-size: 8rem; height: 3rem; }`
	);
	await page.getByText('3.19 pp', { exact: true }).hover();
	const tooltip = page.getByRole('tooltip');
	await expect(tooltip).toBeVisible();
	const surface = page.locator('ui-tooltip').locator('.surface');
	const before = (await surface.boundingBox())!;
	const scroller = page.locator('#scroll');
	const scrollBox = (await scroller.boundingBox())!;
	expect(before.x + before.width).toBeGreaterThan(scrollBox.x + scrollBox.width);
	await scroller.evaluate((node) => (node.scrollLeft = 32));
	await expect.poll(async () => (await surface.boundingBox())?.x).toBeLessThan(before.x);
	await scroller.evaluate((node) => (node.scrollLeft = node.scrollWidth));
	await expect(tooltip).toHaveCount(0);
});

test('TIP-03 wraps long RTL text inside 320 CSS pixels at twice the root text size', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 680 });
	await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
	await mount(
		page,
		`<div dir="rtl">${metric('long', `${definition} ${definition}`)}</div>`,
		'html { font-size: 200%; }'
	);
	const trigger = page.getByText('3.19 pp', { exact: true });
	await trigger.hover();
	await expect(page.getByRole('tooltip')).toBeVisible();
	const surface = page.locator('ui-tooltip').locator('.surface');
	const surfaceBox = (await surface.boundingBox())!;
	const triggerBox = (await trigger.boundingBox())!;
	expect(surfaceBox.x).toBeGreaterThanOrEqual(0);
	expect(surfaceBox.x + surfaceBox.width).toBeLessThanOrEqual(320);
	expect(surfaceBox.y).toBeGreaterThan(triggerBox.y + triggerBox.height);
	expect(surfaceBox.y + surfaceBox.height).toBeLessThanOrEqual(680);
	expect(surfaceBox.height).toBeGreaterThan(triggerBox.height * 2);
	await expect(surface).toHaveCSS('direction', 'rtl');
	await expect(surface).toHaveCSS('animation-name', 'none');
	await expect(surface).toHaveCSS('border-top-style', 'solid');
});

test('TIP-03 replaces the previous tooltip and cleans up when a trigger is removed', async ({
	page
}) => {
	await mount(page, `${helpLink()} ${metric()}`);
	const link = page.getByRole('link', { name: 'Recall' });
	const value = page.getByText('3.19 pp', { exact: true });
	await link.focus();
	await expect(page.locator('#definition')).toBeVisible();
	await value.hover();
	await expect(page.locator('#exact')).toBeVisible();
	await expect(page.locator('#definition')).toBeHidden();
	await value.evaluate((node) => node.remove());
	await expect(page.locator('#exact')).toBeHidden();
	await link.blur();
	await link.focus();
	await expect(page.locator('#definition')).toBeVisible();
	await link.evaluate((node) => node.closest('ui-tooltip')?.remove());
	await expect(page.getByRole('tooltip')).toHaveCount(0);
});

test('TIP-04 leaves a native link operable with a missing or empty description', async ({
	page
}) => {
	await mount(
		page,
		`<ui-tooltip>
			<a href="#article" aria-describedby="empty">Empty description</a>
			<span slot="tooltip" id="empty" role="tooltip"></span>
		</ui-tooltip>
		<ui-tooltip><a href="#article">Missing description</a></ui-tooltip>
		<ui-tooltip><span slot="tooltip" id="unused" role="tooltip">Unused description</span></ui-tooltip>
		<p id="article">Help article</p>`
	);
	for (const link of await page.getByRole('link').all()) {
		await link.focus();
		await expect(page.getByRole('tooltip')).toHaveCount(0);
		await page.keyboard.press('Enter');
		await expect(page).toHaveURL(/#article$/);
	}
});
