import { buttonStyles } from './button.styles';
import { chicletStyles } from './chiclet.styles';
import { dialogStyles } from './dialog.styles';
import { metricTooltipStyles } from './metric-tooltip.styles';
import { pageHeaderStyles } from './page-header.styles';
import { notificationStyles } from './notification.styles';
import { tableStyles } from './table.styles';
import { trainModelStyles } from './train-model.styles';
import { workflowDotStyles } from './workflow-dot.styles';

/**
 * Adopts shared document-level style sheets, including heading focus outlines.
 * Follows specification/COMPONENTS.md §6.2 and specification/plans/step-2-set-target.md §D4.
 */
export function initGlobalStyles(): void {
	if (typeof document === 'undefined') return;

	const sheets = [
		buttonStyles,
		chicletStyles,
		dialogStyles,
		metricTooltipStyles,
		pageHeaderStyles,
		tableStyles,
		notificationStyles,
		trainModelStyles,
		workflowDotStyles
	]
		.map((s) => s.styleSheet)
		.filter((sheet): sheet is CSSStyleSheet => Boolean(sheet));

	document.adoptedStyleSheets = [...document.adoptedStyleSheets, ...sheets];
}
