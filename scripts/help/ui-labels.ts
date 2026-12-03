import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { marked } from 'marked';
import type { HelpPath } from '../../src/types/routes';
import { ROOT_DIR } from '../config';
import type { HelpArticleSource } from './article-sources';
import type { HelpAuditFinding } from './audit';
import { parseHelpArticleTokens } from './markdown-directives';

function articleLabels(
	article: HelpArticleSource,
	articles: ReadonlyMap<HelpPath, HelpArticleSource>
): Set<string> {
	const labels = new Set<string>();
	marked.walkTokens(parseHelpArticleTokens(article, articles), (token) => {
		if (token.type === 'helpInline' && typeof token.text === 'string' && token.text) {
			labels.add(token.text);
		}
	});
	return labels;
}

/** Checks that every referenced UI label appears in one declared source file. */
export async function checkHelpUiLabels(
	articles: ReadonlyMap<HelpPath, HelpArticleSource>,
	root = ROOT_DIR
): Promise<HelpAuditFinding[]> {
	const findings: HelpAuditFinding[] = [];
	const sourceDir = path.join(await realpath(root), 'src') + path.sep;
	const contents = new Map<string, string | undefined>();
	for (const article of articles.values()) {
		const labels = articleLabels(article, articles);
		const report = (message: string) => {
			findings.push({ rule: 'HELP-UI-1', level: 'error', path: article.entry.path, message });
		};
		const declared: unknown = article.markdown.data.surfaces;
		const surfaces = Array.isArray(declared)
			? declared.filter((value): value is string => typeof value === 'string')
			: [];
		if (labels.size && !surfaces.length) {
			report('Articles using :ui must declare a source surface.');
			continue;
		}
		const sources: string[] = [];
		for (const surface of surfaces) {
			if (!contents.has(surface)) {
				try {
					const file = await realpath(path.resolve(root, surface));
					contents.set(
						surface,
						surface.startsWith('src/') && file.startsWith(sourceDir)
							? await readFile(file, 'utf8')
							: undefined
					);
				} catch {
					contents.set(surface, undefined);
				}
			}
			const text = contents.get(surface);
			if (text === undefined)
				report(`Source surface '${surface}' does not exist under src/.`);
			else sources.push(text);
		}
		for (const label of labels) {
			if (!sources.some((text) => text.includes(label))) {
				report(
					`UI label '${label}' does not appear verbatim in a declared source surface.`
				);
			}
		}
	}
	return findings;
}
