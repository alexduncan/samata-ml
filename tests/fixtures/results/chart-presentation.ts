import { expect } from 'storybook/test';

/** Assert visible bottom and left axes, tick labels, guides and title positions after Plot settles. */
export function expectQuantitativeChart(
	svg: SVGSVGElement,
	yTitle: string,
	verticalGrid: boolean,
	countAxis = true
) {
	const axisInk = getComputedStyle(svg).color;
	expect(svg.querySelector('rect[fill="none"][stroke]')).toBeNull();
	const paintedLines = [...svg.querySelectorAll<SVGLineElement>('line')].filter((line) => {
		const style = getComputedStyle(line);
		return (
			style.stroke !== 'none' &&
			Number(style.strokeOpacity) > 0 &&
			Number.parseFloat(style.strokeWidth) > 0
		);
	});
	const solidAxes = paintedLines.filter((line) => {
		const style = getComputedStyle(line);
		return style.stroke === axisInk && style.strokeDasharray === 'none';
	});
	expect(solidAxes).toHaveLength(2);
	const bottomAxis = solidAxes.find((line) => line.y1.baseVal.value === line.y2.baseVal.value)!;
	const leftAxis = solidAxes.find((line) => line.x1.baseVal.value === line.x2.baseVal.value)!;
	expect(bottomAxis).toBeDefined();
	expect(leftAxis).toBeDefined();
	const left = bottomAxis.x1.baseVal.value;
	const right = bottomAxis.x2.baseVal.value;
	const top = leftAxis.y1.baseVal.value;
	const bottom = leftAxis.y2.baseVal.value;
	const width = right - left;
	const height = bottom - top;
	expect(leftAxis.x1.baseVal.value).toBe(left);
	expect(bottomAxis.y1.baseVal.value).toBe(bottom);
	expect(width).toBeGreaterThan(200);
	expect(height).toBeGreaterThan(50);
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
	const guides = paintedLines.filter((line) => getComputedStyle(line).stroke !== axisInk);
	const horizontal = guides.filter(
		(line) =>
			Math.abs(line.x1.baseVal.value - line.x2.baseVal.value) >= width * 0.75 &&
			line.y1.baseVal.value === line.y2.baseVal.value
	);
	const vertical = guides.filter(
		(line) =>
			Math.abs(line.y1.baseVal.value - line.y2.baseVal.value) >= height * 0.75 &&
			line.x1.baseVal.value === line.x2.baseVal.value
	);
	expect(horizontal.length).toBeGreaterThan(2);
	expect(horizontal.every((line) => line.y1.baseVal.value > top)).toBe(true);
	if (verticalGrid) expect(vertical.length).toBeGreaterThan(2);
	expect(vertical.every((line) => line.x1.baseVal.value < right)).toBe(true);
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
	expect(title.getBoundingClientRect().right).toBeLessThan(leftAxis.getBoundingClientRect().left);
	return { left, right, top, bottom, width, height };
}
