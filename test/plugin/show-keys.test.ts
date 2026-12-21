import { readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../src/shared/gamepack';
import { IDLE_GAME } from '../../src/shared/idle';
import { reduce } from '../../src/shared/reducer';
import { freshShow, type ShowContent } from '../../src/shared/show';
import type { Action, GameState, Sport } from '../../src/shared/types';
import { actionFor, keySpecFor, pressKey } from '../../src/plugin/keys';

const CONTENT: ShowContent = { announcer: 'Pat Lee', startAt: null, messages: ['A', 'B', 'C'], sponsors: [{ name: 'Pizza', logo: null }] };
const SPORTS: Sport[] = ['basketball', 'soccer', 'volleyball', 'baseball', 'football'];
const game = (sport: Sport, content = CONTENT): GameState => ({ ...IDLE_GAME[sport](DEFAULT_PACK.teams as never), show: freshShow(content) });

// a hub that keeps what it is sent
function hubOf(s: GameState): { state: GameState; dispatch(a: Action): void; getState(): GameState } {
	const h = { state: s, dispatch(a: Action) { h.state = reduce(h.state, a, 0).state; }, getState: () => h.state };
	return h;
}

describe('Broadcast keys', () => {
	it('send the same action in every sport', () => {
		for (const sport of SPORTS) {
			expect(actionFor('slate', { slate: 'final' }, sport), sport).toEqual({ type: 'slate', kind: 'final' });
			expect(actionFor('lower', { lower: 'sponsor' }, sport), sport).toEqual({ type: 'lower', kind: 'sponsor' });
			expect(actionFor('lower', { lower: 'skip' }, sport), sport).toEqual({ type: 'skipMessage' });
			expect(actionFor('clearShow', {}, sport), sport).toEqual({ type: 'clearShow' });
		}
	});
	it('a key without a setting does nothing', () => {
		expect(actionFor('slate', {}, 'soccer')).toBeNull();
		expect(actionFor('lower', {}, 'soccer')).toBeNull();
	});
	it('a layout key of another sport still works', () => {
		expect(actionFor('slate', { slate: 'halftime', sport: 'football' }, 'soccer')).toEqual({ type: 'slate', kind: 'halftime' });
	});
	it('a card key turns red while its card is on air, and names the break by sport', () => {
		const h = hubOf(game('volleyball'));
		expect(keySpecFor('slate', { slate: 'halftime' }, h.state, 0)).toMatchObject({ top: 'CARD', main: 'BREAK', bottom: 'SHOW', bg: '#151d41' });
		expect(pressKey(h, 'slate', { slate: 'halftime' })).toBe(true);
		expect(keySpecFor('slate', { slate: 'halftime' }, h.state, 0)).toMatchObject({ main: 'BREAK', bottom: 'ON AIR', bg: '#b3261e' });
		expect(keySpecFor('slate', { slate: 'halftime' }, game('soccer'), 0).main).toBe('HALF');
	});
	it('message and sponsor keys say which comes next', () => {
		const h = hubOf(game('basketball'));
		expect(keySpecFor('lower', { lower: 'message' }, h.state, 0)).toMatchObject({ top: 'MESSAGE', main: 'SHOW', bottom: 'NEXT 1 OF 3' });
		pressKey(h, 'lower', { lower: 'message' });
		expect(keySpecFor('lower', { lower: 'message' }, h.state, 0)).toMatchObject({ main: 'NEXT', bottom: 'NEXT 2 OF 3' });
		pressKey(h, 'lower', { lower: 'skip' });
		expect(keySpecFor('lower', { lower: 'skip' }, h.state, 0)).toMatchObject({ main: 'SKIP', bottom: 'NEXT 3 OF 3' });
		expect(keySpecFor('lower', { lower: 'announcer' }, h.state, 0)).toMatchObject({ main: 'SHOW', bottom: 'PAT LEE' });
	});
	it('a lower third with nothing set says so', () => {
		const s = game('football', { ...CONTENT, sponsors: [] });
		expect(keySpecFor('lower', { lower: 'sponsor' }, s, 0)).toMatchObject({ top: 'SPONSOR', main: '-', bottom: 'NONE SET' });
	});
	it('Clear shows whether anything is up', () => {
		const h = hubOf(game('baseball'));
		expect(keySpecFor('clearShow', {}, h.state, 0)).toMatchObject({ main: 'CLEAR', bottom: 'NONE UP' });
		pressKey(h, 'slate', { slate: 'weather' });
		expect(keySpecFor('clearShow', {}, h.state, 0)).toMatchObject({ bottom: 'ON AIR' });
		pressKey(h, 'clearShow', {});
		expect(h.state.show.slate).toBeNull();
	});
});

describe('the Broadcast folder', () => {
	const zip = unzipSync(readFileSync('dist/Branham-Scorebug.streamDeckProfile'));
	const pages = Object.entries(zip).filter(([n]) => /Profiles\/[^/]+\/manifest\.json$/.test(n) && n.split('/').length > 3)
		.map(([, b]) => JSON.parse(strFromU8(b)) as { Controllers: { Actions: Record<string, { UUID: string; Settings: Record<string, unknown> }> | null }[] });
	const broadcast = pages.find((p) => Object.values(p.Controllers[0].Actions ?? {}).some((a) => a.UUID === 'com.branham.scorebug.clearshow'));
	it('sits on the home page, under the sports', () => {
		const FOLDER = 'com.elgato.streamdeck.profile.openchild';
		const home = pages.find((p) => { const a = Object.values(p.Controllers[0].Actions ?? {}); return a.length > 0 && a.every((k) => k.UUID === FOLDER); });
		expect(Object.keys(home?.Controllers[0].Actions ?? {}).sort()).toEqual(['0,0', '0,1', '1,0', '2,0', '3,0', '4,0']);
	});
	it('has every card, every lower third, Clear and Show/Hide Bug', () => {
		const keys = Object.values(broadcast?.Controllers[0].Actions ?? {}).map((a) => `${a.UUID.split('.').pop()} ${String(a.Settings.slate ?? a.Settings.lower ?? '')}`.trim());
		expect(keys.sort()).toEqual([
			'backtoparent', 'clearshow', 'lower announcer', 'lower message', 'lower skip', 'lower sponsor',
			'slate final', 'slate halftime', 'slate starting', 'slate technical', 'slate weather', 'visibility',
		]);
	});
});
