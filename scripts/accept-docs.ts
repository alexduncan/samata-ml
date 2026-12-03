import { runHelpDocsCommand } from './help/lock';

try {
	const changes = await runHelpDocsCommand('accept', process.argv.slice(2));
	console.log(changes.join('\n'));
} catch (error) {
	console.error(error instanceof Error ? error.message : String(error));
	process.exitCode = 1;
}
