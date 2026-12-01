/**
 * Wire the interactive draft evidence in a single Storybook canvas.
 * @param {ShadowRoot} root Canvas content containing the comparison layout.
 * @param {'aligned' | 'mixed' | 'states'} scenario Review fixture to activate.
 * @returns {() => void} Removes the canvas listeners and chart observer.
 */
export function installComparisonReview(root, scenario) {
	const listeners = new AbortController();
	const listen = (element, event, handler) =>
		element.addEventListener(event, handler, { signal: listeners.signal });

	// SVG labels use viewBox units. Account for the SVG's display scale to keep text readable.
	const chartObserver = new ResizeObserver((entries) => {
		for (const { target, contentRect } of entries) {
			const viewBoxWidth = target.viewBox.baseVal.width;
			if (viewBoxWidth > 0 && contentRect.width > 0) {
				target.style.setProperty(
					'--plot-units-per-pixel',
					viewBoxWidth / contentRect.width
				);
			}
		}
	});
	for (const chart of root.querySelectorAll('svg.results-chart-plot[viewBox]')) {
		chartObserver.observe(chart);
	}

	for (const fieldset of root.querySelectorAll('fieldset[data-model-selection]')) {
		const error = fieldset.querySelector('[data-model-selection-error]');
		const status = fieldset.querySelector('[data-model-selection-status]');
		const errorText = error.querySelector('.notification-text').textContent.trim();

		listen(fieldset, 'change', () => {
			const overLimit =
				fieldset.querySelectorAll('input[type="checkbox"]:checked').length > 8;
			const wasOverLimit = !error.hidden;
			if (overLimit === wasOverLimit) return;

			error.hidden = !overLimit;
			if (overLimit) {
				fieldset.setAttribute('aria-describedby', error.id);
				fieldset.setAttribute('aria-invalid', 'true');
			} else {
				fieldset.removeAttribute('aria-describedby');
				fieldset.removeAttribute('aria-invalid');
			}
			status.textContent = overLimit ? errorText : '';
		});
	}

	for (const button of root.querySelectorAll('button[data-comparison-details]')) {
		const table = root.getElementById(button.getAttribute('aria-controls'));
		const label = button.querySelector('[data-details-label]');
		if (!table || !label) continue;
		const details = table.querySelectorAll('[data-comparison-detail]');
		listen(button, 'click', () => {
			const opening = button.getAttribute('aria-expanded') === 'false';
			for (const detail of details) {
				if (!opening && detail.contains(root.activeElement)) button.focus();
				detail.hidden = !opening;
			}
			button.setAttribute('aria-expanded', String(opening));
			label.textContent = opening ? 'Hide details' : 'Show details';
		});
	}

	for (const button of root.querySelectorAll('button[data-results-details]')) {
		const panel = root.getElementById(button.getAttribute('aria-controls'));
		const label = button.querySelector('[data-details-label]');
		if (!panel || !label) continue;
		listen(button, 'click', () => {
			const opening = panel.hidden;
			if (!opening && panel.contains(root.activeElement)) button.focus();
			panel.hidden = !opening;
			button.setAttribute('aria-expanded', String(opening));
			label.textContent = opening ? 'Hide details' : 'Show details';
		});
	}

	for (const controls of root.querySelectorAll('[data-importance-controls]')) {
		const section = controls.closest('section');
		const sort = controls.querySelector('[data-importance-sort]');
		const share = controls.querySelector('[data-importance-share]');
		const status = controls.querySelector('[data-importance-status]');

		function updateImportance() {
			const mode = share.checked ? 'share' : 'drop';
			const order = (left, right) => {
				const name = left.dataset.importanceFeature.localeCompare(
					right.dataset.importanceFeature
				);
				if (sort.value === 'alphabetical') return name;
				const average =
					Number(right.dataset.importanceAverage) -
					Number(left.dataset.importanceAverage);
				const disagreement =
					Number(right.dataset.importanceDisagreement) -
					Number(left.dataset.importanceDisagreement);
				return (sort.value === 'disagreement' ? disagreement : 0) || average || name;
			};
			for (const panel of section.querySelectorAll('[data-importance-display]')) {
				panel.hidden = panel.dataset.importanceDisplay !== mode;
			}
			for (const row of section.querySelectorAll('[data-importance-share-row]')) {
				row.hidden = !share.checked;
			}
			for (const cohort of section.querySelectorAll('[data-importance-cohort]')) {
				const table = cohort.querySelector('table');
				const rows = Array.from(
					table.querySelectorAll('tbody[data-importance-feature]')
				).sort(order);
				for (const row of rows) table.append(row);
				for (const panel of cohort.querySelectorAll('[data-importance-display]')) {
					const plot = panel.querySelector('svg > g');
					const marks = Array.from(plot.querySelectorAll('[data-importance-feature]'));
					const positions = marks
						.map((mark) => Number(mark.dataset.importanceY))
						.sort((a, b) => a - b);
					for (const [index, mark] of marks.sort(order).entries()) {
						mark.setAttribute('transform', 'translate(0 ' + positions[index] + ')');
					}
				}
			}
			status.textContent =
				'Showing ' +
				(share.checked ? 'shares of model totals' : 'balanced accuracy drops') +
				' in ' +
				sort.selectedOptions[0].textContent +
				' order.';
		}

		listen(controls, 'change', updateImportance);
	}

	// The comparison drafts each use two example runs with reversible A/B evidence.
	for (const fieldset of root.querySelectorAll('fieldset[data-comparison-pair]')) {
		const scope = fieldset.closest('main');
		const modelA = fieldset.querySelector('select[data-pair-a]');
		const modelB = fieldset.querySelector('select[data-pair-b]');
		const swap = fieldset.querySelector('button[data-pair-swap]');
		const status = fieldset.querySelector('[data-pair-status]');
		if (!scope || !modelA || !modelB || !swap || !status) continue;

		const initialA = modelA.value;
		const signedValues = Array.from(
			scope.querySelectorAll('[data-pair-signed]'),
			(element) => ({
				element,
				original: element.textContent.trim()
			})
		);
		const captions = scope.querySelectorAll('[data-pair-label]');
		const originalFigures = scope.querySelectorAll('[data-pair-original]');
		const reversedFigures = scope.querySelectorAll('[data-pair-reversed]');

		function renderPair() {
			for (const option of modelA.options) option.disabled = option.value === modelB.value;
			for (const option of modelB.options) option.disabled = option.value === modelA.value;

			const reversed = modelA.value !== initialA;
			const nameA = modelA.selectedOptions[0].textContent.trim();
			const nameB = modelB.selectedOptions[0].textContent.trim();
			for (const caption of captions) {
				caption.textContent = caption.dataset.pairLabel === 'a' ? nameA : nameB;
			}
			for (const { element, original } of signedValues) {
				const oppositeSign = { '+': '−', '−': '+' }[original.charAt(0)];
				element.textContent =
					reversed && oppositeSign ? oppositeSign + original.slice(1) : original;
			}
			for (const figure of originalFigures) figure.hidden = reversed;
			for (const figure of reversedFigures) figure.hidden = !reversed;
		}

		listen(swap, 'click', () => {
			const previousA = modelA.value;
			modelA.value = modelB.value;
			modelB.value = previousA;
			renderPair();
			status.textContent =
				'Model A is ' +
				modelA.selectedOptions[0].textContent.trim() +
				'. Model B is ' +
				modelB.selectedOptions[0].textContent.trim() +
				'.';
		});

		renderPair();
	}

	if (scenario === 'aligned') {
		const ropeWidth = root.querySelector('[data-rope-width]');
		const ropeSection = ropeWidth?.closest('section');
		const pair = root.querySelector('[data-comparison-pair]');
		const ropeFixtures = new Map([
			[0.1, [18, 2, 80]],
			[1, [12, 20, 68]],
			[2, [7, 40, 53]],
			[10, [0, 100, 0]]
		]);

		let sampledRopeWidth = 1;

		function updateRope() {
			const message = ropeSection.querySelector('[data-rope-width-message]');
			const valid = ropeWidth.validity.valid;
			const typedWidth = ropeWidth.valueAsNumber;
			const hasSample = valid && ropeFixtures.has(typedWidth);
			ropeWidth.setAttribute('aria-invalid', String(!valid));
			if (hasSample) sampledRopeWidth = typedWidth;
			const width = sampledRopeWidth;
			const sample = ropeFixtures.get(width);
			const widthLabel = width + (width === 1 ? ' percentage point' : ' percentage points');
			ropeSection.querySelector('[data-rope-width-value]').textContent = widthLabel;
			const first = pair.querySelector('[data-pair-a]').value;
			const values = first === '2' ? [...sample].reverse() : sample;
			let position = 30;
			for (const [index, probability] of values.entries()) {
				for (const cell of ropeSection.querySelectorAll(
					'[data-rope-value="' + index + '"]'
				)) {
					cell.textContent = probability + '%';
				}
				for (const cell of ropeSection.querySelectorAll(
					'[data-rope-frequency="' + index + '"]'
				)) {
					cell.textContent = probability + ' in 100';
				}
				const size = 5.8 * probability;
				const bar = ropeSection.querySelector('[data-rope-bar="' + index + '"]');
				bar.setAttribute('x', String(position));
				bar.setAttribute('width', String(size));
				if (index !== 1) {
					const amber = index === 0 ? first === '1' : first === '2';
					const colour = amber ? 'var(--amber-700)' : 'var(--blue-700)';
					bar.setAttribute('fill', colour);
					ropeSection
						.querySelector('[data-rope-legend="' + index + '"]')
						.setAttribute('fill', colour);
				}
				const chartLabel = ropeSection.querySelector(
					'[data-rope-chart-value="' + index + '"]'
				);
				chartLabel.setAttribute('x', String(position + size / 2));
				chartLabel.textContent = size > 35 ? probability + '%' : '';
				position += size;
			}
			const description =
				'Model A higher ' +
				values[0] +
				'%, practically equivalent ' +
				values[1] +
				'%, Model B higher ' +
				values[2] +
				'%.';
			ropeSection.querySelector('[data-rope-chart-desc]').textContent = description;
			message.textContent = !valid
				? 'Enter a value from 0.1 to 10 in steps of 0.1. Showing the last preview at ' +
					widthLabel +
					'. ' +
					description
				: !hasSample
					? 'No preview result is available for this width. Showing the last preview at ' +
						widthLabel +
						'. ' +
						description
					: 'Preview for ' + widthLabel + '. ' + description;
		}

		listen(ropeWidth, 'input', updateRope);
		listen(pair, 'change', updateRope);
		listen(pair.querySelector('[data-pair-swap]'), 'click', updateRope);
	}

	if (scenario === 'states') {
		const actualClass = root.querySelector('#comparison-actual-class');
		const actualStatus = root.querySelector('#actual-class-status');
		const actualRows = root.querySelectorAll('[data-actual-class]');
		const updateActualClass = () => {
			const all = actualClass.value === '';
			for (const row of actualRows) {
				row.hidden = all
					? Number(row.dataset.actualClass) >= 20
					: row.dataset.actualClass !== actualClass.value;
			}
			actualStatus.textContent = all
				? 'Showing the 20 largest actual classes.'
				: 'Showing ' + actualClass.selectedOptions[0].textContent + '.';
		};
		listen(actualClass, 'change', updateActualClass);
		updateActualClass();

		const showExtra = root.querySelector('#comparison-show-extra-importance');
		const extra = root.querySelector('#comparison-extra-importance');
		listen(showExtra, 'click', () => {
			const opening = extra.hidden;
			extra.hidden = !opening;
			showExtra.setAttribute('aria-expanded', String(opening));
			showExtra.textContent = opening ? 'Show first 15 features' : 'Show all 16 features';
		});
	}

	return () => {
		listeners.abort();
		chartObserver.disconnect();
	};
}
