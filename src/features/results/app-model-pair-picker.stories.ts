import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, fn, userEvent } from 'storybook/test';
import type { ModelOptionView } from './app-comparison-model-selector';
import type { AppModelPairPicker, ModelPairChangeDetail } from './app-model-pair-picker';
import './app-model-pair-picker';

interface Args {
	models: ModelOptionView[];
	pairA: number | null;
	pairB: number | null;
	dir?: 'ltr' | 'rtl';
	fieldset?: boolean;
}
const models: ModelOptionView[] = [
	{ num: 1, label: 'Model 1', color: 'amber' },
	{ num: 2, label: 'Model 2', color: 'sky' }
];
const meta = {
	title: 'Results/Model pair',
	component: 'app-model-pair-picker',
	tags: ['autodocs'],
	parameters: {
		a11y: { test: 'error' },
		docs: {
			description: {
				component: 'Do compare either ordering. Do not select the same model twice.'
			}
		}
	},
	render: (args: Args) => {
		const wrapper = document.createElement('div');
		wrapper.dir = args.dir ?? 'ltr';
		const element = document.createElement('app-model-pair-picker');
		element.models = args.models;
		element.pairA = args.pairA;
		element.pairB = args.pairB;
		element.labels = {
			legend: args.fieldset ? 'Models to compare' : undefined,
			modelA: 'Model A',
			modelB: 'Model B',
			swap: 'Swap models A and B',
			order: 'Model A is Model 1; Model B is Model 2.'
		};
		wrapper.addEventListener('app-model-pair-change', (event) => {
			const { pairA, pairB } = (event as CustomEvent<ModelPairChangeDetail>).detail;
			const nameA = args.models.find((model) => model.num === pairA)?.label;
			const nameB = args.models.find((model) => model.num === pairB)?.label;
			element.pairA = pairA;
			element.pairB = pairB;
			element.labels = {
				...element.labels,
				order: `Model A is ${nameA}. Model B is ${nameB}.`
			};
		});
		wrapper.append(element);
		return wrapper;
	}
} satisfies Meta<Args>;
export default meta;
type Story = StoryObj<Args>;
/** Two models with an enabled swap. */ export const TwoModels: Story = {
	args: { models, pairA: 1, pairB: 2 }
};
/** A named group commits the new order when Swap is activated by keyboard. */
export const NamedFieldset: Story = {
	name: 'MCR-C04 Swap in the named fieldset',
	args: { models, pairA: 1, pairB: 2, fieldset: true },
	play: async ({ canvasElement }) => {
		const picker = canvasElement.querySelector<AppModelPairPicker>('app-model-pair-picker')!;
		await picker.updateComplete;
		const root = picker.shadowRoot!;
		const fieldset = root.querySelector('fieldset')!;
		const modelA = root.querySelector<HTMLSelectElement>('#pair-a')!;
		const modelB = root.querySelector<HTMLSelectElement>('#pair-b')!;
		const swap = root.querySelector('button')!;
		const status = root.querySelector('[role="status"]')!;
		expect(fieldset).toHaveAccessibleName('Models to compare');
		expect(modelA).toHaveAccessibleName('Model A');
		expect(modelB).toHaveAccessibleName('Model B');
		expect(modelA.querySelector('option[value="2"]')).toBeDisabled();
		expect(modelB.querySelector('option[value="1"]')).toBeDisabled();

		const changes = fn();
		canvasElement.addEventListener('app-model-pair-change', changes);
		swap.focus();
		await userEvent.keyboard(' ');
		await picker.updateComplete;
		expect(changes).toHaveBeenCalledTimes(1);
		expect(changes.mock.calls[0]?.[0]).toMatchObject({
			bubbles: true,
			composed: true,
			detail: { pairA: 2, pairB: 1 }
		});
		expect(modelA).toHaveValue('2');
		expect(modelB).toHaveValue('1');
		expect(root.activeElement).toBe(swap);
		expect(status).toHaveTextContent('Model A is Model 2. Model B is Model 1.');
		canvasElement.removeEventListener('app-model-pair-change', changes);
	}
};

/** An incomplete pair cannot be swapped. */ export const Invalid: Story = {
	name: 'MCR-C04 Incomplete pair',
	args: { models, pairA: null, pairB: null, fieldset: true },
	play: async ({ canvasElement }) => {
		const picker = canvasElement.querySelector<AppModelPairPicker>('app-model-pair-picker')!;
		await picker.updateComplete;
		expect(picker.shadowRoot!.querySelector('button')).toBeDisabled();
	}
};
/** Long labels wrap. */ export const LongLabel: Story = {
	args: {
		models: [
			{
				num: 1,
				label: 'A classifier with a very long descriptive model name',
				color: 'amber'
			},
			models[1]!
		],
		pairA: 1,
		pairB: 2,
		fieldset: true
	}
};
/** Right-to-left layout. */ export const RTL: Story = {
	args: { models, pairA: 1, pairB: 2, dir: 'rtl', fieldset: true }
};
/** The current results route retains the legacy layout in RTL. */
export const LegacyRTL: Story = {
	args: { models, pairA: 1, pairB: 2, dir: 'rtl' }
};
/** Long labels in the legacy layout. */
export const LegacyLongLabel: Story = {
	args: { ...LongLabel.args, fieldset: false }
};
