import { describe, expect, it } from 'bun:test';
import path from 'node:path';
import { collectHelpArticleSources, type HelpArticleSource } from '../scripts/help/article-sources';
import {
	checkHelpCoverage,
	getDocumentedHelpKeys,
	getExposedHelpKeys,
	type HelpKeys
} from '../scripts/help/coverage';
import { getHelpModelFamily } from '../scripts/help/model-families';
import type { HelpDocType } from '../src/types/content';
import type { HelpPath } from '../src/types/routes';

const MLP = 'mlp-classifier';
const MLP_PATH = '/help/models/neural-networks/mlp-classifier';
const ACTIVATION = `${MLP}.activation`;

function fixtureArticle(
	path: HelpPath,
	docType: HelpDocType,
	models: readonly string[],
	option?: string
): HelpArticleSource {
	return {
		entry: {
			id: path,
			path,
			docType,
			lang: 'en',
			models,
			option,
			parentPath: '/help',
			order: 10,
			title: 'Help fixture',
			description: 'A fixture article.'
		},
		sourcePath: `${path}.md`,
		filePath: `/fixture${path}.md`,
		fragmentPath: path.slice('/help/'.length),
		markdown: { data: {}, body: '' }
	};
}

const mlpArticle = fixtureArticle(MLP_PATH, 'model', [MLP]);
const activationArticle = fixtureArticle(
	'/help/models/neural-networks/activation',
	'hyperparameter',
	[MLP],
	'activation'
);

function outstanding(articles: readonly HelpArticleSource[]): HelpKeys {
	const exposed = getExposedHelpKeys();
	const documented = getDocumentedHelpKeys(articles);
	return {
		models: exposed.models.filter((key) => !documented.models.includes(key)),
		options: exposed.options.filter((key) => !documented.options.includes(key))
	};
}

describe('Help coverage ratchet', () => {
	it('DOC-SYNC-2: the installed catalogue and the tracked content have matching pending coverage', async () => {
		const errors: string[] = [];
		const root = path.resolve(import.meta.dir, '../content');
		const { articles } = await collectHelpArticleSources(root, 'en', errors);
		const lock = (await Bun.file(path.join(root, 'help-docs.lock.json')).json()) as {
			pending: HelpKeys;
		};
		expect(errors).toEqual([]);
		expect(checkHelpCoverage(articles.values(), lock.pending)).toEqual([]);
	});

	it('HELP-COV-1 and HELP-COV-2 require each missing article to be pending', () => {
		const articles = [mlpArticle, activationArticle];
		const pending = outstanding(articles);
		expect(checkHelpCoverage(articles, pending)).toEqual([]);
		expect(checkHelpCoverage([], pending)).toEqual([
			`HELP-COV-1: '${MLP}' has no Help article and is not pending`,
			`HELP-COV-2: '${ACTIVATION}' has no Help article and is not pending`
		]);
	});

	it('HELP-COV-3 rejects documented, unknown and non-exposed pending keys', () => {
		const articles = [mlpArticle, activationArticle];
		const pending = outstanding(articles);
		const nonExposed = [
			'logistic-regression.classWeight',
			'logistic-regression.nIterations',
			'logistic-regression.threshold',
			'logistic-regression.fixtureOption'
		];
		const failures = checkHelpCoverage(articles, {
			models: [MLP, ...pending.models, 'unknown-classifier'],
			options: [ACTIVATION, ...pending.options, ...nonExposed]
		});
		expect(failures).toEqual([
			`HELP-COV-3: documented key '${MLP}' is still pending`,
			`HELP-COV-3: pending key 'unknown-classifier' is unknown or not exposed`,
			`HELP-COV-3: documented key '${ACTIVATION}' is still pending`,
			...nonExposed.map((key) => `HELP-COV-3: pending key '${key}' is unknown or not exposed`)
		]);
	});

	it('HELP-COV-4 rejects duplicate, hidden and aliased declarations and allows fixed options', () => {
		const hidden = fixtureArticle(
			'/help/models/linear-models/class-weight',
			'hyperparameter',
			['logistic-regression'],
			'classWeight'
		);
		const alias = fixtureArticle(
			'/help/models/linear-models/n-iterations',
			'hyperparameter',
			['logistic-regression'],
			'nIterations'
		);
		const fixed = fixtureArticle(
			'/help/models/linear-models/threshold',
			'hyperparameter',
			['logistic-regression'],
			'threshold'
		);
		const duplicate = fixtureArticle(
			`${MLP_PATH}/activation`,
			'hyperparameter',
			[MLP],
			'activation'
		);
		expect(
			checkHelpCoverage([activationArticle, fixed], outstanding([activationArticle, fixed]))
		).toEqual([]);
		const articles = [activationArticle, duplicate, hidden, alias, fixed];
		expect(checkHelpCoverage(articles, outstanding(articles))).toEqual([
			`HELP-COV-4: ${duplicate.sourcePath}: '${ACTIVATION}' is already declared in ${activationArticle.sourcePath}`,
			`HELP-COV-4: ${hidden.sourcePath}: 'logistic-regression.classWeight' is unknown, hidden or aliased`,
			`HELP-COV-4: ${alias.sourcePath}: 'logistic-regression.nIterations' is unknown, hidden or aliased`
		]);
	});

	it('HELP-FAM-1 requires a permanent Help slug for every classifier family', () => {
		const pending = getExposedHelpKeys();
		expect(checkHelpCoverage([], pending)).toEqual([]);
		expect(
			checkHelpCoverage([], pending, (model) =>
				model === MLP ? undefined : getHelpModelFamily(model)
			)
		).toEqual([`HELP-FAM-1: '${MLP}' has no Help family slug`]);
	});
});
