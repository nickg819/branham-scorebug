import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHub, type Hub } from '../../src/hub/server';
import type { HubMeta } from '../../src/shared/types';

let dir: string;
let hub: Hub;
let meta: HubMeta | null;
const WIDE = [['note'], ['bug', 'away'], ['home']];
const DOCK = [['home', 'bug']];

async function open(): Promise<void> {
	hub = createHub({ dataDir: dir, packDir: path.join(dir, 'pack'), staticDir: path.join(dir, 'static'), port: 0, log: () => {} });
	meta = null;
	hub.onChange((_s, m) => { meta = m; });
	await hub.start();
}
beforeEach(async () => { dir = await mkdtemp(path.join(os.tmpdir(), 'ly-')); await open(); });
afterEach(async () => { await hub.stop(); await rm(dir, { recursive: true, force: true }); });

describe('the control panel layout', () => {
	it('is kept by sport and view, and outlasts a restart and a reset game', async () => {
		hub.dispatch({ type: 'layout', sport: 'basketball', view: 'wide', columns: WIDE });
		hub.dispatch({ type: 'layout', sport: 'basketball', view: 'dock', columns: DOCK });
		hub.dispatch({ type: 'layout', sport: 'soccer', view: 'dock', columns: DOCK });
		hub.dispatch({ type: 'resetGame' });
		await hub.stop();
		await open();
		hub.dispatch({ type: 'score', team: 'home', delta: 1 });
		expect(meta?.layouts.basketball).toEqual({ wide: WIDE, dock: DOCK });
		expect(meta?.layouts.soccer).toEqual({ dock: DOCK });
	});
	it('goes back to the usual one view at a time', () => {
		hub.dispatch({ type: 'layout', sport: 'basketball', view: 'wide', columns: WIDE });
		hub.dispatch({ type: 'layout', sport: 'basketball', view: 'dock', columns: DOCK });
		hub.dispatch({ type: 'layout', sport: 'basketball', view: 'wide', columns: null });
		expect(meta?.layouts.basketball).toEqual({ dock: DOCK });
	});
	it('starts with the usual layout when the file is damaged, and never touches the game', async () => {
		hub.dispatch({ type: 'score', team: 'home', delta: 2 });
		const before = hub.getState();
		hub.dispatch({ type: 'layout', sport: 'basketball', view: 'wide', columns: WIDE });
		expect(hub.getState()).toBe(before);
		await hub.stop();
		expect(JSON.parse(await readFile(path.join(dir, 'layouts.json'), 'utf8')).basketball.wide).toEqual(WIDE);
		await writeFile(path.join(dir, 'layouts.json'), '{"basketball":');
		await open();
		hub.dispatch({ type: 'score', team: 'home', delta: 1 });
		expect(meta?.layouts).toEqual({});
	});
});
