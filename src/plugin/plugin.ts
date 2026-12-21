import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import streamDeck from '@elgato/streamdeck';
import { createHub } from '../hub/server';
import { dataDir, packDir } from '../hub/paths';
import { HUB_PORT } from '../shared/constants';
import * as keys from './actions';
import { LiveKeys } from './live';

const log = (msg: string, err?: unknown): void => {
	if (err) streamDeck.logger.error(msg, err);
	else streamDeck.logger.info(msg);
};

// bin/plugin.js sits next to static/
const staticDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'static');

async function main(): Promise<void> {
	const live = new LiveKeys(log);
	keys.useLive(live);
	const home = os.homedir();
	const hub = createHub({ dataDir: dataDir(process.platform, home, process.env), packDir: packDir(home), staticDir, port: HUB_PORT, log });
	try {
		const port = await hub.start();
		live.attach(hub);
		log(`hub: listening on 127.0.0.1:${port}`);
	} catch (err) {
		log('hub: failed to start', err);
		live.markFailed(err);
	}
	for (const sig of ['SIGINT', 'SIGTERM'] as const) {
		process.once(sig, () => void hub.stop().catch((err: unknown) => log('hub: stop failed', err)).finally(() => process.exit(0)));
	}
	for (const A of [keys.ScoreAction, keys.FoulAction, keys.TimeoutAction, keys.ClockAction, keys.PeriodAction, keys.VisibilityAction, keys.NoteAction, keys.DoubleFoulAction, keys.CardAction, keys.PkAction, keys.FinalAction, keys.ClockAdjustAction]) {
		streamDeck.actions.registerAction(new A());
	}
	await streamDeck.connect();
}

main().catch((err: unknown) => log('plugin: fatal', err));
