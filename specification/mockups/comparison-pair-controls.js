// The comparison drafts each use two example runs with reversible A/B evidence.
for (const fieldset of document.querySelectorAll('fieldset[data-comparison-pair]')) {
	const scope = fieldset.closest('main');
	const modelA = fieldset.querySelector('select[data-pair-a]');
	const modelB = fieldset.querySelector('select[data-pair-b]');
	const swap = fieldset.querySelector('button[data-pair-swap]');
	const status = fieldset.querySelector('[data-pair-status]');
	if (!scope || !modelA || !modelB || !swap || !status) continue;

	const initialA = modelA.value;
	const signedValues = Array.from(scope.querySelectorAll('[data-pair-signed]'), (element) => ({
		element,
		original: element.textContent.trim()
	}));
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

	swap.addEventListener('click', () => {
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
