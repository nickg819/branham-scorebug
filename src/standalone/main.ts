import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { isSea } from 'node:sea';
import { createHub } from '../hub/server';
import { dataDir, packDir } from '../hub/paths';
import { HUB_PORT } from '../shared/constants';

// the backup app: the same hub the Stream Deck plugin runs, in a window of its own, for when the Stream Deck app fails.
// It shares the plugin's data and game pack folders, so either one picks up where the other left off.

const BUG = `http://127.0.0.1:${HUB_PORT}/bug`;
const CONTROL = `http://127.0.0.1:${HUB_PORT}/control`;

const stamp = (): string => new Date().toLocaleTimeString();
const log = (msg: string, err?: unknown): void => {
	console.log(`${stamp()}  ${msg}`);
	if (err) console.log(`          ${err instanceof Error ? err.message : String(err)}`);
};

// static/ sits next to the app; run from source, BACKUP_STATIC points at the plugin's static folder
function staticDir(): string {
	if (isSea()) return path.join(path.dirname(process.execPath), 'static');
	return process.env.BACKUP_STATIC ?? path.resolve('com.branham.scorebug.sdPlugin', 'static');
}

function openInBrowser(url: string): void {
	const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['open', [url]];
	const child = spawn(cmd, args, { detached: true, stdio: 'ignore' });
	child.on('error', () => log(`Open ${url} in your browser.`));
	child.unref();
}

// a Windows console closes when the app ends, so a message stays up until Enter
function waitForEnter(): Promise<void> {
	console.log('\nPress Enter to close this window.');
	const rl = readline.createInterface({ input: process.stdin });
	return new Promise((resolve) => rl.once('line', () => { rl.close(); resolve(); }));
}

function printRunning(pack: string): void {
	console.log([
		'',
		'  Branham Scorebug backup is running.',
		'',
		`  OBS browser source:  ${BUG}`,
		`  Control panel:       ${CONTROL}`,
		`  Game pack folder:    ${pack}`,
		'',
		'  Leave this window open during the game. Close it to stop the scorebug.',
		'',
	].join('\n'));
}

function explainFailure(err: unknown): string {
	if ((err as NodeJS.ErrnoException).code === 'EADDRINUSE') {
		return 'The scorebug is already running, most likely in the Stream Deck app. You do not need the backup app while it works.\n'
			+ 'To switch to the backup, quit the Stream Deck app first, then open this app again.';
	}
	return `The scorebug could not start: ${err instanceof Error ? err.message : String(err)}`;
}

async function main(): Promise<void> {
	process.title = 'Branham Scorebug backup';
	const home = os.homedir();
	const pack = packDir(home);
	const hub = createHub({ dataDir: dataDir(process.platform, home, process.env), packDir: pack, staticDir: staticDir(), port: HUB_PORT, log });
	try {
		await hub.start();
	} catch (err) {
		console.log(`\n${explainFailure(err)}`);
		await waitForEnter();
		process.exit(1);
	}
	printRunning(pack);
	openInBrowser(CONTROL);
	for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
		process.once(sig, () => void hub.stop().finally(() => process.exit(0)));
	}
}

void main();
