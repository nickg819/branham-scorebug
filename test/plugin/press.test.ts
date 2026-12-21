import { mkdtempSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createHub, type Hub } from '../../src/hub/server';
import { saveState } from '../../src/hub/store';
import { BRANHAM, SOCCER_NFHS } from '../../src/shared/constants';
import { freshSoccerGame } from '../../src/shared/soccer/rules';
import type { SoccerState } from '../../src/shared/types';
import { pressKey } from '../../src/plugin/keys';
import { asBasketball } from '../hub/basketball-hub';

let hub: Hub | null = null;
let port = 0;
afterEach(async () => { await hub?.stop(); hub = null; });

async function startHub(seed?: SoccerState): Promise<Hub> {
	const root = mkdtempSync(path.join(os.tmpdir(), 'press-'));
	if (seed) await saveState(path.join(root, 'data'), seed, Date.now());
	const staticDir = path.join(root, 'static');
	mkdirSync(staticDir);
	hub = createHub({ dataDir: path.join(root, 'data'), packDir: path.join(root, 'pack'), staticDir, port: 0, log: () => undefined });
	port = await hub.start();
	return hub;
}

describe('pressKey', () => {
	it('ten fast home +1 presses add exactly ten', async () => {
		const h = asBasketball(await startHub());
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

const WG = { name: 'WILLOW GLEN', short: 'WG', color: '#a9152b', dark: '#55000f', accent: '#fec64f', logo: null };
const seed = (gameType: 'regular' | 'playoff' = 'regular'): SoccerState =>
	freshSoccerGame({ ...SOCCER_NFHS, gameType }, { home: BRANHAM, away: WG }, 'b');
const soccerOf = (h: Hub): SoccerState => {
	const s = h.getState();
	if (s.sport !== 'soccer') throw new Error('not soccer');
	return s;
};

describe('pressKey in soccer', () => {
	it('a basketball key is refused and the state object is unchanged', async () => {
		const h = await startHub(seed());
		const before = h.getState();
		expect(pressKey(h, 'foul', { team: 'home', delta: 1 })).toBe(false);
		expect(h.getState()).toBe(before);
	});

	it('ten fast home +1 presses make exactly ten goals', async () => {
		const h = await startHub(seed());
		for (let i = 0; i < 10; i++) expect(pressKey(h, 'score', { team: 'home', delta: 1 })).toBe(true);
		expect(soccerOf(h).scores.home.score).toBe(10);
	});

	it('a kick by the team not up is recorded; none after the shootout is decided', async () => {
		const s = seed('playoff');
		s.period = 'PK';
		s.pkFirst = 'home';
		s.scores.home.pk = ['make'];
		const h = await startHub(s);
		expect(pressKey(h, 'pk', { team: 'home', pkResult: 'make' })).toBe(true);
		expect(soccerOf(h).scores.home.pk).toEqual(['make', 'make']);
		const d = seed('playoff');
		d.period = 'PK';
		d.pkFirst = 'home';
		d.scores.home.pk = ['make', 'make', 'make', 'make', 'make'];
		d.scores.away.pk = ['miss', 'miss', 'miss', 'miss', 'miss'];
		const h2 = await startHub(d);
		await h.stop();
		expect(pressKey(h2, 'pk', { team: 'away', pkResult: 'make' })).toBe(false);
		expect(pressKey(h2, 'pk', { team: 'home', pkResult: 'undo' })).toBe(true);
	});

	it('refuses a kick outside the shootout and an undo with no kicks', async () => {
		const h = await startHub(seed('playoff'));
		expect(pressKey(h, 'pk', { team: 'home', pkResult: 'make' })).toBe(false);
		const p = seed('playoff');
		p.period = 'PK';
		const h2 = await startHub(p);
		expect(pressKey(h2, 'pk', { team: 'home', pkResult: 'undo' })).toBe(false);
	});

	it('refuses the clock keys outside timed periods', async () => {
		for (const period of ['ER', 'OTB2', 'PK', 'FT']) {
			const s = seed('playoff');
			s.period = period;
			const h = await startHub(s);
			const before = h.getState();
			expect(pressKey(h, 'clock', {})).toBe(false);
			expect(pressKey(h, 'clockAdjust', { seconds: 60 })).toBe(false);
			expect(h.getState()).toBe(before);
			await h.stop();
		}
		const h = await startHub(seed());
		expect(pressKey(h, 'clockAdjust', { seconds: -60 })).toBe(true);
		expect(h.getState().clock.remainingMs).toBe(39 * 60000);
		expect(pressKey(h, 'clock', {})).toBe(true);
		expect(h.getState().clock.runningSince).not.toBeNull();
	});

	it('Goal and Card keys use the pending name and clear it', async () => {
		const s = seed();
		s.pending.home = '8 J. SMITH';
		const h = await startHub(s);
		const ctl = new AbortController();
		const res = await fetch(`http://127.0.0.1:${port}/events`, { signal: ctl.signal });
		const reader = res.body!.getReader();
		const dec = new TextDecoder();
		let text = '';
		const seen = async (needle: string): Promise<void> => {
			while (!text.includes(needle)) text += dec.decode((await reader.read()).value);
		};
		await seen('"kind":"state"');
		expect(pressKey(h, 'score', { team: 'home', delta: 1 })).toBe(true);
		await seen('"type":"goal"');
		expect(text).toContain('"player":"8 J. SMITH"');
		expect(soccerOf(h).pending.home).toBe('');
		h.dispatch({ type: 'player', team: 'home', player: '9 A. LEE' });
		expect(pressKey(h, 'card', { team: 'home', cardKind: 'yellow' })).toBe(true);
		await seen('"type":"carded"');
		expect(text).toContain('"player":"9 A. LEE"');
		ctl.abort();
		expect(soccerOf(h).pending.home).toBe('');
	});
});
