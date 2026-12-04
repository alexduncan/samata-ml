import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, waitFor } from 'storybook/test';
import { sanitiseFragment } from '../../common/content/sanitise-fragment';
import { HELP_ROUTES } from '../../router/help-routes';
import type { AppContentDialog } from './app-content-dialog';
import './app-content-dialog';

type ContentDialogArgs = Pick<
	AppContentDialog,
	| 'open'
	| 'heading'
	| 'status'
	| 'contentLang'
	| 'contentDir'
	| 'labels'
	| 'notFoundHref'
	| 'topic'
	| 'helpNavigation'
	| 'anchorRequest'
> & { longContent?: boolean; helpContent?: boolean };

function prose(rtl: boolean, long: boolean): DocumentFragment {
	const fragment = document.createDocumentFragment();
	if (long) {
		for (const label of ['الأول', 'الثاني', 'الثالث']) {
			const paragraph = document.createElement('p');
			paragraph.textContent = 'مراجعة النتائج ومعلومات مجموعة البيانات. '.repeat(18);
			const button = document.createElement('button');
			button.type = 'button';
			button.textContent = label;
			fragment.append(paragraph, button);
		}
		return fragment;
	}
	const paragraph = document.createElement('p');
	paragraph.textContent = rtl
		? 'تتم معالجة البيانات داخل المتصفح.'
		: 'Your dataset and models stay in this browser.';
	fragment.append(paragraph);
	if (rtl) return fragment;
	const heading = document.createElement('h3');
	heading.textContent = 'Stored data';
	const table = document.createElement('table');
	const caption = document.createElement('caption');
	caption.textContent = 'Browser storage';
	const header = document.createElement('thead');
	const headerRow = document.createElement('tr');
	for (const label of ['Store', 'Contents']) {
		const cell = document.createElement('th');
		cell.scope = 'col';
		cell.textContent = label;
		headerRow.append(cell);
	}
	header.append(headerRow);
	const body = document.createElement('tbody');
	const row = document.createElement('tr');
	for (const label of ['IndexedDB', 'Dataset rows']) {
		const cell = document.createElement('td');
		cell.textContent = label;
		row.append(cell);
	}
	body.append(row);
	table.append(caption, header, body);
	fragment.append(heading, table);
	return fragment;
}

function helpProse(rtl: boolean): DocumentFragment {
	const text = rtl
		? {
				figure: 'رسم يوضّح نموذج التصنيف',
				concept: 'التصنيف',
				summary: 'المزيد من التفاصيل',
				body: 'يتعلّم النموذج من الأمثلة.',
				link: 'مقالات المساعدة',
				section: 'طريقة التصنيف',
				caption: 'الإعدادات',
				value: 'القيمة',
				row: 'الخيار',
				ui: 'متابعة'
			}
		: {
				figure: 'Diagram showing a classifier',
				concept: 'Classification',
				summary: 'More detail',
				body: 'The model learns from examples.',
				link: 'Help articles',
				section: 'How classification works',
				caption: 'Settings',
				value: 'Value',
				row: 'Choice',
				ui: 'Continue'
			};
	return sanitiseFragment(
		`
		<p><a href="#how-classification-works">${text.section}</a></p>
		<figure class="help-figure">
			<img class="help-figure-image" src="/assets/logistic-regression.svg" alt="${text.figure}">
			<figcaption>${text.figure}</figcaption>
		</figure>
		<aside class="concept-callout" aria-label="${text.concept}"><p>${text.body}</p></aside>
		<details class="help-details"><summary>${text.summary}</summary><p>${text.body}</p></details>
		<ul class="help-children"><li><a href="${HELP_ROUTES.hub}">${text.link}</a></li></ul>
		<table class="option-facts">
			<caption>${text.caption}</caption>
			<thead><tr><th scope="col">${text.row}</th><th scope="col">${text.value}</th></tr></thead>
			<tbody><tr><th scope="row">${text.row}</th><td>${text.value}</td></tr></tbody>
		</table>
		<p><strong class="ui-label">${text.ui}</strong></p>
		<h2 id="how-classification-works">${text.section}</h2><p>${text.body}</p>
	`,
		true
	);
}

const helpNavigation = {
	label: 'Help breadcrumbs',
	breadcrumbs: [
		{ href: '/help', title: 'Help' },
		{ href: '/help/models', title: 'Models' },
		{ href: '/help/models/neural-networks', title: 'Neural networks' }
	],
	backLabel: 'Back to Models'
} as const satisfies NonNullable<AppContentDialog['helpNavigation']>;

const meta = {
	title: 'Shell/Content Dialog',
	component: 'app-content-dialog',
	parameters: {
		docs: {
			description: {
				component:
					'Do: pass a sanitised DocumentFragment, translated labels and index-derived Help navigation. Handle Back and Close as separate intents. Supply a new anchor sequence for each target activation. Use the not-found state for a topic the Help index does not list. Don’t: pass HTML strings, report an unlisted topic as a load error, or use a Back intent to close the overlay.'
			}
		}
	},
	args: {
		open: true,
		heading: 'Privacy Policy',
		status: 'loading' as AppContentDialog['status'],
		contentLang: '',
		contentDir: '' as '' | 'ltr' | 'rtl',
		notFoundHref: '',
		topic: '',
		helpNavigation: null,
		anchorRequest: null,
		labels: {
			close: 'Close',
			loadError:
				'This content could not be loaded. Check your connection, then close this dialog and try again.',
			notFound: 'We could not find this Help topic. The link may be out of date.',
			notFoundAction: 'Browse all Help topics'
		}
	},
	render: (args) =>
		html`<app-content-dialog
			.open=${args.open}
			.heading=${args.heading}
			.status=${args.status}
			.topic=${args.topic}
			.notFoundHref=${args.notFoundHref}
			.content=${args.status === 'ready'
				? args.helpContent
					? helpProse(args.contentDir === 'rtl')
					: prose(args.contentDir === 'rtl', Boolean(args.longContent))
				: null}
			.contentLang=${args.contentLang}
			.contentDir=${args.contentDir}
			.helpNavigation=${args.helpNavigation}
			.anchorRequest=${args.anchorRequest}
			.labels=${args.labels}></app-content-dialog>`
} satisfies Meta<ContentDialogArgs>;
export default meta;
type Story = StoryObj<ContentDialogArgs>;

/** Empty, busy body while the loader is pending. */
export const Loading: Story = {};
/** Safe structured prose with correctly scoped table headers. */
export const Ready: Story = { args: { status: 'ready', contentLang: 'en', contentDir: 'ltr' } };
/** A single translated load failure alert. */
export const Error: Story = { args: { status: 'error' } };
/** A long title wraps beside the native icon control. */
export const LongHeading: Story = {
	args: {
		status: 'ready',
		heading:
			'Privacy and browser storage information with a long descriptive heading that wraps beside its close control'
	}
};
/** Ready content supplies its language and right-to-left direction. */
export const RTL: Story = {
	beforeEach: () => {
		document.documentElement.lang = 'ar';
		document.documentElement.dir = 'rtl';
	},
	args: {
		status: 'ready',
		heading: 'خصوصية البيانات',
		contentLang: 'ar',
		contentDir: 'rtl',
		labels: {
			close: 'إغلاق',
			loadError: 'تعذّر تحميل المحتوى.',
			notFound: 'تعذّر العثور على موضوع المساعدة.',
			notFoundAction: 'تصفّح جميع مواضيع المساعدة'
		}
	}
};

/** The sticky header leaves the three keyboard controls reachable in long Arabic prose. */
export const LongRtlContent: Story = {
	...RTL,
	args: {
		...RTL.args,
		longContent: true,
		heading: 'معلومات مهمة جداً عن مجموعة البيانات ونتائج التحليل'
	}
};

/** An unlisted article offers the Help hub without showing an alert. */
export const NotFound: Story = {
	args: { status: 'not-found', heading: 'Help topic not found', notFoundHref: HELP_ROUTES.hub }
};

/** Longer recovery copy wraps in the not-found state. */
export const NotFoundLongText: Story = {
	args: {
		...NotFound.args,
		heading: 'Help topic could not be found',
		labels: {
			...meta.args.labels,
			notFound:
				'We could not find this Help topic. The link you followed may be out of date or the topic may have moved.',
			notFoundAction: 'Browse all available Help topics'
		}
	}
};

/** Sanitised Help prose with a figure, callout, disclosure, links and settings table. */
export const HelpProse: Story = {
	args: {
		status: 'ready',
		heading: 'Guide to classification',
		contentLang: 'en',
		contentDir: 'ltr',
		helpContent: true,
		helpNavigation
	}
};

/** Help article prose and its table in a right-to-left locale. */
export const HelpProseRTL: Story = {
	...RTL,
	args: {
		...RTL.args,
		heading: 'دليل التصنيف',
		helpContent: true,
		helpNavigation: {
			label: 'مسار التنقّل في المساعدة',
			breadcrumbs: [
				{ href: '/help', title: 'المساعدة' },
				{ href: '/help/models', title: 'نماذج التصنيف وفهم نتائجها في متصفّحك' }
			],
			backLabel: 'العودة إلى مقالة المساعدة حول نماذج التصنيف وفهم النتائج في المتصفّح'
		}
	}
};

/** The Help root has neither an ancestor landmark nor a Back control on its first visit. */
export const HelpRoot: Story = {
	args: {
		...HelpProse.args,
		heading: 'Help',
		helpNavigation: { label: 'Help breadcrumbs', breadcrumbs: [], backLabel: null }
	}
};

/** Back can recover the previous topic while loading. */
export const HelpLoading: Story = {
	args: {
		heading: 'Neural networks',
		helpNavigation: { ...helpNavigation, breadcrumbs: [] }
	}
};

/** Back remains available after a Help fragment request fails. */
export const HelpError: Story = {
	args: { ...HelpLoading.args, status: 'error' }
};

/** Back remains available when the Help index does not list the requested article. */
export const HelpNotFound: Story = {
	args: { ...NotFound.args, helpNavigation: { ...helpNavigation, breadcrumbs: [] } }
};

/** An explicit request moves focus to the rendered section. */
export const HelpAnchored: Story = {
	args: {
		...HelpProse.args,
		helpNavigation: {
			...helpNavigation,
			backLabel: 'Back to an introduction to choosing classification models for your data'
		},
		anchorRequest: { id: 'how-classification-works', sequence: 1 }
	},
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector('app-content-dialog')!;
		const shadow = element.shadowRoot!;
		await waitFor(() => expect(shadow.activeElement?.id).toBe('how-classification-works'));
	}
};
