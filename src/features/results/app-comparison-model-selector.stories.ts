import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, fn, userEvent } from 'storybook/test';
import type { ComparisonSelectionChangeDetail } from './app-comparison-model-selector';
import type {
	AppComparisonModelSelector,
	ComparisonControlModelOption
} from './app-comparison-model-selector';
import './app-comparison-model-selector';

type Args = {
	models: ComparisonControlModelOption[];
	selected: readonly number[];
	dir?: 'ltr' | 'rtl';
};

const colours = [
	'amber',
	'blue',
	'teal',
	'purple',
	'red',
	'green',
	'pink',
	'sky',
	'olive',
	'neutral'
] as const;
const models = colours.map((color, index) => ({
	num: index + 1,
	label: `Model ${index + 1}`,
	color
}));
const selected = models.slice(0, 8).map((model) => model.num);
const unavailable: ComparisonControlModelOption = {
	num: 11,
	label: 'Model 11',
	color: 'neutral',
	unavailableReason: 'Run could not be loaded.'
};
const labels = {
	models: 'Select models to compare',
	limit: 'Select eight models or fewer to update the comparison.'
};

const meta = {
	title: 'Results/Comparison model selector',
	component: 'app-comparison-model-selector',
	tags: ['autodocs'],
	args: { models, selected },
	parameters: {
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Do keep the last valid comparison applied while the learner corrects their selection. Don’t prevent choosing a ninth model.'
			}
		}
	},
	render: (args: Args) => {
		const wrapper = document.createElement('div');
		wrapper.dir = args.dir ?? 'ltr';
		const element = document.createElement('app-comparison-model-selector');
		element.models = args.models;
		element.selected = args.selected;
		element.labels = labels;
		wrapper.addEventListener('app-comparison-selection-change', (event) => {
			element.selected = (
				event as CustomEvent<ComparisonSelectionChangeDetail>
			).detail.selected;
		});
		wrapper.append(element);
		return wrapper;
	}
} satisfies Meta<Args>;
export default meta;
type Story = StoryObj<Args>;

async function controls(canvas: HTMLElement) {
	const picker = canvas.querySelector<AppComparisonModelSelector>(
		'app-comparison-model-selector'
	)!;
	await picker.updateComplete;
	const root = picker.shadowRoot!;
	const input = (num: number) => root.querySelector<HTMLInputElement>(`input[value="${num}"]`)!;
	const toggle = async (num: number) => {
		const checkbox = input(num);
		checkbox.focus();
		await userEvent.keyboard(' ');
		await picker.updateComplete;
	};
	return {
		picker,
		root,
		input,
		toggle,
		notice: () => root.querySelector('.notification-error'),
		status: root.querySelector('[role="status"]')!
	};
}

/** An over-limit attempt leaves the last confirmed comparison applied until correction. */
export const EightNineAndTen: Story = {
	name: 'MCR-C03 Eight, nine and ten',
	play: async ({ canvasElement }) => {
		const { picker, root, input, toggle, notice, status } = await controls(canvasElement);
		const changes = fn();
		canvasElement.addEventListener('app-comparison-selection-change', changes);
		const fieldset = root.querySelector('fieldset')!;
		expect(notice()).toBeNull();
		const announcements = fn();
		const observer = new MutationObserver(announcements);
		observer.observe(status, { childList: true, characterData: true, subtree: true });

		try {
			await toggle(9);
			expect(input(9)).toBeChecked();
			expect(notice()).toHaveTextContent(labels.limit);
			expect(notice()?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
			expect(notice()?.querySelector('svg')).toHaveAttribute('fill', 'currentColor');
			expect(fieldset).toHaveAttribute('aria-describedby', 'model-selection-error');
			expect(status).toHaveTextContent(labels.limit);

			await toggle(10);
			expect(root.querySelectorAll('input:checked')).toHaveLength(10);
			expect(changes).not.toHaveBeenCalled();
			expect(announcements).toHaveBeenCalledTimes(1);
			expect(picker.selected).toEqual(selected);
		} finally {
			observer.disconnect();
		}

		await toggle(1);
		expect(root.querySelectorAll('input:checked')).toHaveLength(9);
		expect(notice()).not.toBeNull();
		expect(changes).not.toHaveBeenCalled();

		await toggle(10);
		expect(notice()).toBeNull();
		expect(fieldset).not.toHaveAttribute('aria-describedby');
		expect(changes).toHaveBeenCalledTimes(1);
		expect(changes.mock.calls[0]?.[0]).toMatchObject({
			bubbles: true,
			composed: true,
			detail: { selected: [2, 3, 4, 5, 6, 7, 8, 9] }
		});
		expect(root.activeElement).toBe(input(10));
		canvasElement.removeEventListener('app-comparison-selection-change', changes);
	}
};

/** Equivalent controlled inputs preserve a draft, and new eligibility restores the confirmed set. */
export const RecoveryAndUnavailable: Story = {
	name: 'MCR-C03 Recovery and unavailable',
	args: { models: [...models, unavailable] },
	play: async ({ canvasElement }) => {
		const { picker, root, input, toggle, notice } = await controls(canvasElement);
		const changes = fn();
		canvasElement.addEventListener('app-comparison-selection-change', changes);
		expect(input(11)).toBeDisabled();
		expect(input(11)).toHaveAccessibleName('11 Model 11 Run could not be loaded.');

		await toggle(9);
		picker.labels = { ...labels, models: 'Select the models to compare' };
		picker.selected = [...selected].reverse();
		await picker.updateComplete;
		expect(notice()).toHaveTextContent(labels.limit);
		expect(input(9)).toBeChecked();

		await toggle(9);
		expect(notice()).toBeNull();
		expect(changes).not.toHaveBeenCalled();

		await toggle(9);
		picker.models = picker.models.filter((model) => model.num !== 10);
		await picker.updateComplete;
		expect(notice()).toBeNull();
		expect(root.querySelectorAll('input:checked')).toHaveLength(8);
		expect(input(9)).not.toBeChecked();
		expect(changes).not.toHaveBeenCalled();

		await toggle(9);
		expect(notice()).not.toBeNull();
		const replacement = canvasElement.ownerDocument.createElement(
			'app-comparison-model-selector'
		);
		replacement.models = picker.models;
		replacement.selected = picker.selected;
		replacement.labels = picker.labels;
		picker.replaceWith(replacement);
		const remounted = await controls(canvasElement);
		expect(remounted.notice()).toBeNull();
		expect(remounted.root.querySelectorAll('input:checked')).toHaveLength(8);
		expect(remounted.input(9)).not.toBeChecked();
		expect(remounted.input(11)).toBeDisabled();
		canvasElement.removeEventListener('app-comparison-selection-change', changes);
	}
};

/** The selection cards wrap long labels. */
export const LongLabel: Story = {
	args: {
		models: [
			{
				num: 1,
				label: 'Classifier with an exceptionally long descriptive model name',
				color: 'blue'
			}
		],
		selected: [1]
	}
};

/** The selection cards inherit right-to-left direction. */
export const RTL: Story = {
	args: { dir: 'rtl', models: models.slice(0, 2), selected: [1] }
};
