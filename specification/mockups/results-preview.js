// SVG labels use viewBox units. Account for the SVG's display scale to keep text readable.
const chartObserver = new ResizeObserver((entries) => {
	for (const { target, contentRect } of entries) {
		const viewBoxWidth = target.viewBox.baseVal.width;
		if (viewBoxWidth > 0 && contentRect.width > 0) {
			target.style.setProperty('--plot-units-per-pixel', viewBoxWidth / contentRect.width);
		}
	}
});
for (const chart of document.querySelectorAll('svg.results-chart-plot[viewBox]')) {
	chartObserver.observe(chart);
}

for (const fieldset of document.querySelectorAll('fieldset[data-model-selection]')) {
	const error = fieldset.querySelector('[data-model-selection-error]');
	const status = fieldset.querySelector('[data-model-selection-status]');
	const errorText = error.querySelector('.notification-text').textContent.trim();

	fieldset.addEventListener('change', () => {
		const overLimit = fieldset.querySelectorAll('input[type="checkbox"]:checked').length > 8;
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
