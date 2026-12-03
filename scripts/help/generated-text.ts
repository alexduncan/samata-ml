import { BASE_LOCALE } from '../../src/config/locales';

const GENERATED_TEXT = {
	en: {
		conceptLabel: (title: string) => `Concept: ${title}`,
		conceptLinkText: (title: string) => `Read about ${title}`
	}
} as const;

/** Returns the message formatters used in generated Help prose, with base-locale fallback. */
export function helpGeneratedText(locale: string): (typeof GENERATED_TEXT)['en'] {
	return Object.hasOwn(GENERATED_TEXT, locale)
		? GENERATED_TEXT[locale as keyof typeof GENERATED_TEXT]
		: GENERATED_TEXT[BASE_LOCALE];
}
