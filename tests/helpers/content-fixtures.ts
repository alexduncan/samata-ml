import { expect, type Locator, type Page } from '@playwright/test';
import { HELP_ROUTES } from '../../src/router/help-routes';
import type { ContentDomain, ContentIndex, HelpEntry, PageEntry } from '../../src/types/content';

/** Serves an index and compiled fragments for page-local, same-origin content requests. */
export async function mockContent<D extends ContentDomain>(
	page: Page,
	index: ContentIndex<D>,
	fragments: Readonly<Record<string, string>>
): Promise<void> {
	const indexPath = `/content/${index.locale}/${index.domain}/index.json`;
	await page.route(
		(url) =>
			url.origin === new URL(page.url()).origin &&
			(url.pathname === indexPath || Object.hasOwn(fragments, url.pathname)),
		async (route) => {
			const { pathname } = new URL(route.request().url());
			if (pathname === indexPath) {
				await route.fulfill({
					contentType: 'application/json; charset=utf-8',
					json: index
				});
			} else {
				await route.fulfill({
					contentType: 'text/html; charset=utf-8',
					body: fragments[pathname]!
				});
			}
		}
	);
}

/** Stable published model and family routes used by the description journeys. */
export const MODEL_HELP_PATHS = {
	logistic: '/help/models/linear-models/logistic-regression',
	linear: '/help/models/linear-models',
	mlp: '/help/models/neural-networks/mlp-classifier'
} as const;

/** Provides model Help fixtures while the implementation branch predates the published model corpus. */
export async function provideModelHelp(
	page: Page,
	scenario: 'model' | 'family' | 'missing' | 'fragment-error' | 'index-retry-family' = 'model'
): Promise<void> {
	const known = [
		{
			path: MODEL_HELP_PATHS.logistic,
			title: 'Logistic Regression',
			models: ['logistic-regression'],
			parentPath: MODEL_HELP_PATHS.linear
		},
		{ path: MODEL_HELP_PATHS.linear, title: 'Linear models', parentPath: '/help/models' },
		{
			path: MODEL_HELP_PATHS.mlp,
			title: 'Multi-layer Perceptron',
			models: ['mlp-classifier'],
			parentPath: '/help/models/neural-networks'
		}
	] as const;
	const included =
		scenario === 'family' || scenario === 'index-retry-family'
			? [MODEL_HELP_PATHS.linear, MODEL_HELP_PATHS.mlp]
			: scenario === 'missing'
				? [MODEL_HELP_PATHS.mlp]
				: Object.values(MODEL_HELP_PATHS);
	const fragments = new Map<string, string>();
	const failedFragments = new Set<string>();
	const indexPath = '/content/en/help/index.json';
	const response = await page.request.get(new URL(indexPath, page.url()).href);
	await expect(response).toBeOK();
	const index = (await response.json()) as ContentIndex<'help'>;
	const modelPaths = new Set<string>(Object.values(MODEL_HELP_PATHS));
	const entries = index.entries.filter(
		(entry) => !modelPaths.has(entry.path) || included.some((path) => path === entry.path)
	);
	for (const fixture of known) {
		if (!included.some((path) => path === fixture.path)) continue;
		const published = entries.find((entry) => entry.path === fixture.path);
		const url =
			published?.url ??
			`/content/en/help/model-fixtures-${fixture.path.split('/').at(-1)}.html`;
		if (scenario === 'fragment-error' && fixture.path === MODEL_HELP_PATHS.logistic)
			failedFragments.add(url.split('?')[0]!);
		if (published) continue;
		fragments.set(
			url,
			fixture.path === MODEL_HELP_PATHS.logistic
				? '<p>Fixture introduction.</p><p><a href="https://www.youtube.com/watch?v=EKm0spFxFG4">Logistic Regression in 3 Minutes</a></p><p><a href="https://www.ibm.com/think/topics/logistic-regression">What is logistic regression? (IBM)</a></p>'
				: '<p>Fixture model Help.</p>'
		);
		entries.push({
			...fixture,
			id: fixture.path,
			url,
			docType: 'models' in fixture ? 'model' : 'model-family',
			description: 'Fixture model Help.',
			order: 1,
			lang: 'en',
			headings: []
		});
	}
	let attempts = 0;
	await page.route(
		(url) => url.pathname === indexPath,
		async (route) => {
			if (scenario === 'index-retry-family' && ++attempts === 1)
				await route.fulfill({ status: 503 });
			else await route.fulfill({ json: { ...index, entries } });
		}
	);
	await page.route(
		(url) => fragments.has(url.pathname) || failedFragments.has(url.pathname),
		async (route) => {
			const path = new URL(route.request().url()).pathname;
			if (failedFragments.has(path)) await route.fulfill({ status: 503 });
			else
				await route.fulfill({
					contentType: 'text/html; charset=utf-8',
					body: fragments.get(path)
				});
		}
	);
}

const pages = {
	about: {
		title: 'Project notes for readers',
		heading: 'How this fixture works',
		body: '<h3 id="fixture-about-detail">Further fixture notes</h3><p>See <a href="https://example.org">external docs</a>.</p>'
	},
	'privacy-policy': {
		title: 'Example privacy notice',
		heading: 'Fixture data handling',
		body: '<p>This is the privacy fixture.</p>'
	}
};

const help = {
	help: {
		path: HELP_ROUTES.hub,
		title: 'A short guide for fixtures',
		heading: 'Fixture workflow',
		body:
			'<ol><li>Choose input</li><li>Choose an outcome</li><li>Fit a classifier</li><li>Read the scores</li></ol>' +
			'<p>Fixture workflow paragraph for exercising native dialog scrolling.</p>'.repeat(24) +
			`<p><a href="${HELP_ROUTES.configureModel}">Open fixture configuration</a></p>`
	},
	'select-features': {
		path: HELP_ROUTES.selectFeatures,
		title: 'Example feature selection',
		heading: 'Select the inputs',
		body: '<p>Choose columns for this example.</p>'
	},
	'configure-model': {
		path: HELP_ROUTES.configureModel,
		title: 'Example classifier settings',
		heading: 'Adjust the estimator',
		body: '<p>Choose settings for this example.</p>'
	},
	'training-setup': {
		path: HELP_ROUTES.trainingSetup,
		title: 'Example training choices',
		heading: 'Choose a strategy',
		body: '<h3 id="fixture-training-strategies">Example strategies</h3><table><thead><tr><th scope="col">Strategy</th><th scope="col">Benefits</th><th scope="col">Drawbacks</th></tr></thead><tbody><tr><th scope="row">One split</th><td>Runs once</td><td>One test group</td></tr><tr><th scope="row">Several folds</th><td>Uses multiple groups</td><td>Fits several times</td></tr></tbody></table>'
	}
};

const articles = { ...pages, ...help };

/** Local identifiers for articles backed by the shared fixtures. */
export type ReservedPageFixture = keyof typeof articles;

/** Path of a reserved page fixture fragment, excluding the version query. */
export function fixtureFragmentPath(id: ReservedPageFixture): string {
	if (id === 'about' || id === 'privacy-policy') return `/content/en/pages/${id}.html`;
	return `/content/en/help/${id === 'help' ? 'index' : id}.html`;
}

function makeFixture(id: ReservedPageFixture) {
	const source = articles[id];
	const pathname = fixtureFragmentPath(id);
	const headingId = `fixture-${id}`;
	const headings: PageEntry['headings'] = [{ id: headingId, text: source.heading, level: 2 }];
	if (id === 'about')
		headings.push({ id: 'fixture-about-detail', text: 'Further fixture notes', level: 3 });
	if (id === 'training-setup')
		headings.push({ id: 'fixture-training-strategies', text: 'Example strategies', level: 3 });
	const entry: PageEntry = {
		id,
		lang: 'en',
		title: source.title,
		description: 'Reserved page test fixture',
		url: `${pathname}?v=0123456789ab`,
		headings
	};
	return { entry, pathname, html: `<h2 id="${headingId}">${source.heading}</h2>${source.body}` };
}

const pageFixtures = (Object.keys(pages) as (keyof typeof pages)[]).map(makeFixture);
const helpFixtures = (Object.keys(help) as (keyof typeof help)[]).map((id, order) => {
	const fixture = makeFixture(id);
	const path = help[id].path;
	const entry: HelpEntry = {
		...fixture.entry,
		id: path,
		path,
		docType: id === 'help' ? 'hub' : 'workflow',
		order,
		parentPath: id === 'help' ? null : HELP_ROUTES.hub
	};
	return { ...fixture, entry };
});

/** Installs all reserved page fixtures before navigating to or opening a reserved route. */
export async function mockReservedPages(page: Page): Promise<void> {
	await mockContent(
		page,
		{
			version: 1,
			locale: 'en',
			domain: 'pages',
			entries: pageFixtures.map(({ entry }) => entry)
		},
		Object.fromEntries(pageFixtures.map(({ pathname, html }) => [pathname, html]))
	);
	await mockContent(
		page,
		{
			version: 1,
			locale: 'en',
			domain: 'help',
			entries: helpFixtures.map(({ entry }) => entry)
		},
		Object.fromEntries(helpFixtures.map(({ pathname, html }) => [pathname, html]))
	);
}

/** Checks the fixture marker, ready state and accessible name of a native reserved dialog. */
export async function expectFixturePage(dialog: Locator, id: ReservedPageFixture): Promise<void> {
	const title = articles[id].title;
	await expect(dialog).toBeVisible();
	await expect(dialog.locator('#content-dialog-title')).toHaveText(title);
	await expect(dialog).toHaveAttribute('aria-labelledby', 'content-dialog-title');
	await expect(dialog).toHaveAccessibleName(title);
	const body = dialog.locator('.modal-content');
	await expect(body).toHaveAttribute('aria-busy', 'false');
	await expect(body.locator(`#fixture-${id}`)).toBeVisible();
}
