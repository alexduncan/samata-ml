const SENTENCES = new Intl.Segmenter('en-GB', { granularity: 'sentence' });
const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
const VOWEL_GROUP = /[aeiouy]+/g;

/** Returns the words used for the paragraph and reading-grade checks. */
export function proseWords(text: string): string[] {
	return text.match(WORD) ?? [];
}

function estimateSyllables(word: string): number {
	const text = word.toLowerCase();
	const groups = text.match(VOWEL_GROUP)?.length ?? 0;
	const silentEnding = /(?:[^aeiouyl]e|[aeiouy]le|[^td]ed|[aeiouy][^sxz]es)$/.test(text);
	return Math.max(1, groups - Number(silentEnding));
}

/** Estimates Flesch–Kincaid school grade from prose word, sentence and syllable counts. */
export function readingGrade(passages: readonly string[]): number | undefined {
	let words = 0;
	let syllables = 0;
	let sentences = 0;
	for (const passage of passages) {
		for (const { segment } of SENTENCES.segment(passage)) {
			const tokens = proseWords(segment);
			if (tokens.length === 0) continue;
			sentences++;
			words += tokens.length;
			syllables += tokens.reduce((count, word) => count + estimateSyllables(word), 0);
		}
	}
	return words ? 0.39 * (words / sentences) + 11.8 * (syllables / words) - 15.59 : undefined;
}
