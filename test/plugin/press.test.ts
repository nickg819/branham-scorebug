import { mkdtempSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createHub, type Hub } from '../../src/hub/server';
import { pressKey } from '../../src/plugin/keys';

let hub: Hub | null = null;
afterEach(async () => { await hub?.stop(); hub = null; });

async function startHub(): Promise<Hub> {
	const root = mkdtempSync(path.join(os.tmpdir(), 'press-'));
	const staticDir = path.join(root, 'static');
	mkdirSync(staticDir);
	hub = createHub({ dataDir: path.join(root, 'data'), packDir: path.join(root, 'pack'), staticDir, port: 0, log: () => undefined });
	await hub.start();
	return hub;
}

describe('pressKey', () => {
	it('ten fast home +1 presses add exactly ten', async () => {
		const h = await startHub();
		const before = h.getState().scores.home.score;
		for (let i = 0; i < 10; i++) expect(pressKey(h, 'score', { team: 'home', delta: 1 })).toBe(true);
		expect(h.getState().scores.home.score).toBe(before + 10);
	});

	it('an incomplete key dispatches nothing and reports false', async () => {
		const h = await startHub();
		const before = JSON.stringify(h.getState());
		expect(pressKey(h, 'score', {})).toBe(false);
		expect(JSON.stringify(h.getState())).toBe(before);
	});
});
