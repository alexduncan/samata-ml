import { BASE_LOCALE } from '../../src/config/locales';

const englishNumber = new Intl.NumberFormat('en-GB', { maximumSignificantDigits: 17 });

const GENERATED_TEXT = {
	en: {
		conceptLabel: (title: string) => `Concept: ${title}`,
		conceptLinkText: (title: string) => `Read about ${title}`,
		factsCaption: (label: string) => `${label} at a glance`,
		factRows: {
			label: 'Name in the app',
			codeName: 'Code name',
			defaultValue: 'Default',
			choices: 'Choices',
			allowed: 'Allowed values',
			usedWhen: 'Used when',
			notes: 'Notes in the app',
			description: 'What the app says'
		},
		condition: (key: string, value: string) => `${key} is ${value}`,
		conditionalDefault: (conditions: readonly string[], value: string) =>
			`When ${conditions.join(' and ')}: ${value}`,
		automaticDefault: 'Chosen automatically',
		numberDescription: (integer?: boolean) => (integer ? 'Whole numbers' : 'Numbers'),
		alternativeNumber: (integer?: boolean) => (integer ? 'Or a whole number' : 'Or a number'),
		numberMinimum: (min: number, exclusive?: boolean) =>
			`${exclusive ? 'greater than' : 'from'} ${englishNumber.format(min)}`,
		numberMaximum: (max: number, hasMinimum: boolean) =>
			`${hasMinimum ? 'to' : 'up to'} ${englishNumber.format(max)}`,
		rowCountMaximum: 'up to the number of rows used for training',
		blankDefault: '; or leave blank to use the default',
		nullAlternative: (nullCode: string) => `; or ${nullCode}`,
		layersAllowed: 'One whole number of 1 or more for each hidden layer',
		fixedAllowed: 'Fixed in this app'
	}
} as const;

/** Returns the message formatters used in generated Help prose, with base-locale fallback. */
export function helpGeneratedText(locale: string): (typeof GENERATED_TEXT)['en'] {
	return Object.hasOwn(GENERATED_TEXT, locale)
		? GENERATED_TEXT[locale as keyof typeof GENERATED_TEXT]
		: GENERATED_TEXT[BASE_LOCALE];
}
