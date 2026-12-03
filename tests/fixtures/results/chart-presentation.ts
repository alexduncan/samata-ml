import { expect } from 'storybook/test';

/** Assert visible frame, tick labels, guides and axis title positions after Plot settles. */
export function expectQuantitativeChart(
	svg: SVGSVGElement,
	yTitle: string,
	verticalGrid: boolean,
	countAxis = true
) {
	const axisInk = getComputedStyle(svg).color;
	const frames = [...svg.querySelectorAll<SVGRectElement>('rect[fill="none"][stroke]')];
	expect(frames.length).toBeGreaterThan(0);
	for (const frame of frames) {
		const style = getComputedStyle(frame);
		expect(frame.width.baseVal.value).toBeGreaterThan(200);
		expect(frame.height.baseVal.value).toBeGreaterThan(50);
		expect(style.stroke).toBe(axisInk);
		expect(style.strokeDasharray).toBe('none');
		expect(Number(style.strokeOpacity)).toBeGreaterThan(0);
		expect(Number.parseFloat(style.strokeWidth)).toBeGreaterThan(0);
	}
	const ticks = [...svg.querySelectorAll('path')].flatMap((path) => {
		const style = getComputedStyle(path);
		const visible = style.stroke === axisInk && Number(style.strokeOpacity) > 0;
		return visible && Number.parseFloat(style.strokeWidth) > 0 ? [path.getBBox()] : [];
	});
	expect(
		ticks.filter(({ width, height }) => width >= 2 && width <= 12 && height < 1).length
	).toBeGreaterThan(2);
	expect(
		ticks.filter(({ width, height }) => height >= 2 && height <= 12 && width < 1).length
	).toBeGreaterThan(2);
	const frameWidth = frames[0]!.width.baseVal.value;
	const frameHeight = frames[0]!.height.baseVal.value;
	const lines = [...svg.querySelectorAll<SVGLineElement>('line')].filter((line) => {
		const style = getComputedStyle(line);
		return (
			style.stroke !== 'none' &&
			style.stroke !== axisInk &&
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
