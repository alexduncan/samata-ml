import '../../../src/features/results/app-importance-comparison';
import type { AppImportanceComparison } from '../../../src/features/results/app-importance-comparison';
import { buildImportanceComparison } from '../../../src/features/results/importance-comparison-view-model';
import type { ImportanceSort } from '../../../src/types/state';
import { englishImportanceLabels, importanceFormatters } from './labels';
import { importanceScenario, type ImportanceScenario } from './importance-scenarios';

interface Harness {
	events: { name: string; detail: unknown }[];
	set(
		scenario: ImportanceScenario,
		choices?: { sort?: ImportanceSort; share?: boolean; showAll?: boolean }
	): void;
}

const root = document.getElementById('column')!;
const element: AppImportanceComparison = document.createElement('app-importance-comparison');
element.labels = englishImportanceLabels;
Object.assign(element, importanceFormatters);
root.append(element);

let scenario: ImportanceScenario = 'cross-validation';
function refresh(): void {
	element.view = buildImportanceComparison(importanceScenario(scenario), {
		sort: element.sort,
		share: element.share,
		showAll: element.showAll,
		ropeWidth: 0.01
	});
}
const harness: Harness = {
	events: [],
	set(next, choices = {}) {
		scenario = next;
		element.sort = choices.sort ?? 'average';
		element.share = choices.share ?? false;
		element.showAll = choices.showAll ?? false;
		refresh();
	}
};
for (const name of [
	'app-importance-sort-change',
	'app-importance-share-change',
	'app-importance-show-all-change'
]) {
	element.addEventListener(name, (event) => {
		const detail = (event as CustomEvent).detail as {
			sort?: ImportanceSort;
			share?: boolean;
			showAll?: boolean;
		};
		harness.events.push({ name, detail });
		if (detail.sort !== undefined) element.sort = detail.sort;
		if (detail.share !== undefined) element.share = detail.share;
		if (detail.showAll !== undefined) element.showAll = detail.showAll;
		refresh();
	});
}
harness.set(scenario);
Object.assign(window, { importanceHarness: harness, summaryFixture: true });
