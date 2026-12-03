import { runHelpDocsCommand } from './help/lock';

try {
	const changes = await runHelpDocsCommand('lock', process.argv.slice(2));
	console.log(changes.length ? changes.join('\n') : 'Help locks are current.');
} catch (error) {
	console.error(error instanceof Error ? error.message : String(error));
	process.exitCode = 1;
}
