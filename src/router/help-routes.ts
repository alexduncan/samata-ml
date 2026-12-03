import type { HelpPath } from '../types/routes';

/** Permanent routes used by contextual Help links in the application. */
export const HELP_ROUTES = {
	hub: '/help',
	selectFeatures: '/help/select-features',
	configureModel: '/help/configure-model',
	trainingSetup: '/help/training-setup',
	balancedAccuracy: '/help/metrics/balanced-accuracy',
	macroF1: '/help/metrics/macro-f1',
	expectedCalibrationError: '/help/metrics/expected-calibration-error',
	instanceAgreement: '/help/metrics/instance-agreement'
} as const satisfies Readonly<Record<string, HelpPath>>;

/** Checks whether a path belongs to the Help route family. */
export function isHelpPath(path: string): path is HelpPath {
	return path === HELP_ROUTES.hub || path.startsWith(HELP_ROUTES.hub + '/');
}
