import { expect } from 'storybook/test';

/** Assert visible frame, tick labels, guides and axis title positions after Plot settles. */
export function expectQuantitativeChart(
	svg: SVGSVGElement,
	yTitle: string,
	verticalGrid: boolean,
	countAxis = true
) {
	const frames = [...svg.querySelectorAll<SVGRectElement>('rect[fill="none"][stroke]')];
	expect(frames.length).toBeGreaterThan(0);
	for (const frame of frames) {
		expect(frame.width.baseVal.value).toBeGreaterThan(200);
		expect(frame.height.baseVal.value).toBeGreaterThan(50);
		expect(getComputedStyle(frame).stroke).toBe(getComputedStyle(svg).color);
		expect(getComputedStyle(frame).strokeDasharray).toBe('none');
	}
	const frameWidth = frames[0]!.width.baseVal.value;
	const frameHeight = frames[0]!.height.baseVal.value;
	const lines = [...svg.querySelectorAll<SVGLineElement>('line')].filter((line) => {
		const style = getComputedStyle(line);
		return (
			style.stroke !== 'none' &&
			style.stroke !== getComputedStyle(svg).color &&
			Number(style.strokeOpacity) > 0 &&
			parseFloat(style.strokeWidth) > 0
		);
	});
	const horizontal = lines.filter(
		(line) =>
			Math.abs(line.x1.baseVal.value - line.x2.baseVal.value) >= frameWidth * 0.75 &&
			line.y1.baseVal.value === line.y2.baseVal.value
	);
	const vertical = lines.filter(
		(line) =>
			Math.abs(line.y1.baseVal.value - line.y2.baseVal.value) >= frameHeight * 0.75 &&
			line.x1.baseVal.value === line.x2.baseVal.value
	);
	expect(horizontal.length).toBeGreaterThan(2);
	if (verticalGrid) expect(vertical.length).toBeGreaterThan(2);
	const texts = [...svg.querySelectorAll<SVGTextElement>('[data-plot-axis-text] text')];
	expect(texts.filter((text) => /%/.test(text.textContent ?? '')).length).toBeGreaterThan(3);
	if (countAxis)
		expect(texts.filter((text) => /^\d+$/.test(text.textContent ?? '')).length).toBeGreaterThan(
			2
		);
	else expect(texts.filter((text) => /%/.test(text.textContent ?? '')).length).toBeGreaterThan(8);
	const title = texts.find((text) => text.textContent === yTitle)!;
	expect(title).toBeDefined();
	expect(title.getAttribute('transform')).toContain('rotate(-90)');
	expect(title.getBoundingClientRect().right).toBeLessThan(
		frames[0]!.getBoundingClientRect().left
	);
}
