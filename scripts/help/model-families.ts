import { MODEL_DOCUMENTS, type ClassifierId } from '../../src/features/models/model-catalogue';

/** Permanent Help slugs for the model families in the public catalogue. */
export const HELP_FAMILY_SLUGS = {
	linear: 'linear-models',
	'neural-networks': 'neural-networks',
	trees: 'decision-trees',
	'distance-based': 'nearest-neighbours',
	bayesian: 'naive-bayes',
	'support-vector-machines': 'support-vector-machines'
} as const;

/** Looks up the Help slug for a classifier's catalogue family, when mapped. */
export function getHelpModelFamily(
	model: ClassifierId,
	catalogue: Readonly<Record<string, unknown>> = MODEL_DOCUMENTS
): string | undefined {
	const document = catalogue[model];
	if (!document || typeof document !== 'object' || !('familyId' in document)) return undefined;
	const { familyId } = document;
	return typeof familyId === 'string' && Object.hasOwn(HELP_FAMILY_SLUGS, familyId)
		? HELP_FAMILY_SLUGS[familyId as keyof typeof HELP_FAMILY_SLUGS]
		: undefined;
}
