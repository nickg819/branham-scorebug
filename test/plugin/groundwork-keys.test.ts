import { afterEach, describe, expect, it } from 'vitest';
import { BRANHAM, NEUTRAL_COLORS, NFHS, SOCCER_NFHS } from '../../src/shared/constants';
import { ADDED } from '../../src/shared/added-sports';
import { freshGame } from '../../src/shared/rules';
import { freshSoccerGame } from '../../src/shared/soccer/rules';
import type { Action, AddedSport, GameState, Sport, TeamInfo } from '../../src/shared/types';
import { actionFor, homeSport, keySpecFor, pressKey, SPORT_KEYS, type KeyKind } from '../../src/plugin/keys';

const AWAY: TeamInfo = { name: 'VISITORS', short: 'VIS', ...NEUTRAL_COLORS, logo: null };
const teams = { home: BRANHAM, away: AWAY };
const basketball = (): GameState => freshGame(NFHS, teams, 'b');
const soccer = (): GameState => freshSoccerGame(SOCCER_NFHS, teams, 'b');
const added = (sport: AddedSport): GameState => ADDED[sport].fresh({}, teams, 'b');

const INERT = { bg: '#2a2b30', fg: '#8d8f9c', main: '-' };
const SHARED: KeyKind[] = ['visibility', 'note'];
const ALL: KeyKind[] = ['score', 'foul', 'timeout', 'clock', 'period', 'visibility', 'note', 'doubleFoul', 'card', 'pk', 'final', 'clockAdjust'];
const STUBS: AddedSport[] = ['volleyball', 'baseball', 'football'];
const saved = { ...SPORT_KEYS };

afterEach(() => { Object.assign(SPORT_KEYS, saved); });

describe('inert faces name the sport that owns the kind', () => {
	it.each(['foul', 'timeout', 'doubleFoul'] as KeyKind[])('%s on a soccer state says BASKETBALL', (kind) => {
		expect(keySpecFor(kind, { team: 'home' }, soccer(), 0)).toEqual({ ...INERT, top: 'BASKETBALL' });
	});
	it.each(['card', 'pk', 'final'] as KeyKind[])('%s on a basketball state says SOCCER', (kind) => {
		expect(keySpecFor(kind, { team: 'home' }, basketball(), 0)).toEqual({ ...INERT, top: 'SOCCER' });
	});
	it('homeSport is the first sport with a face for the kind', () => {
		expect(homeSport('clockAdjust')).toBe('basketball');
		expect(homeSport('pk')).toBe('soccer');
		expect(homeSport('score')).toBe('basketball');
	});
	it.each(STUBS)('%s draws an inert face for every kind but visibility and note', (sport) => {
		for (const kind of ALL.filter((k) => !SHARED.includes(k))) {
			const k = keySpecFor(kind, { team: 'home' }, added(sport), 0);
			expect(k.bg).toBe(INERT.bg);
			expect(k.top).toBe(SPORT_KEYS[homeSport(kind)].label);
		}
		expect(keySpecFor('visibility', {}, added(sport), 0).main).toBe('LIVE');
		expect(keySpecFor('note', { text: 'HI' }, added(sport), 0).main).toBe('HI');
	});
});

describe('a sport adds a kind with only its own files', () => {
	it('draws the shared kind in its own style and the new kind elsewhere as inert', () => {
		const face = () => ({ bg: '#123456', fg: '#fff', top: 'VB', main: 'TO' });
		SPORT_KEYS.volleyball = { ...SPORT_KEYS.volleyball, faces: { timeout: face, rotate: face } as never };
		expect(keySpecFor('timeout', {}, added('volleyball'), 0).top).toBe('VB');
		expect(keySpecFor('timeout', {}, soccer(), 0).top).toBe('BASKETBALL');
		expect(keySpecFor('rotate' as KeyKind, {}, soccer(), 0).top).toBe('VOLLEYBALL');
		expect(keySpecFor('rotate' as KeyKind, {}, basketball(), 0).top).toBe('VOLLEYBALL');
	});
});

describe('actionFor', () => {
	it('keeps the shared actions in every sport that has them', () => {
		expect(actionFor('visibility', {}, 'volleyball')).toEqual({ type: 'visible' });
		expect(actionFor('note', { text: 'HI' }, 'football')).toEqual({ type: 'note', text: 'HI', team: 'none' });
		expect(actionFor('clock', {}, 'soccer')).toEqual({ type: 'clockToggle' });
	});
	it.each(STUBS)('%s has no clock, so its clock keys press nothing', (sport) => {
		expect(actionFor('clock', {}, sport)).toBeNull();
		expect(actionFor('clockAdjust', { seconds: 60 }, sport)).toBeNull();
		expect(actionFor('score', { team: 'home', delta: 1 }, sport)).toBeNull();
	});
});

describe('pressKey', () => {
	const hubFor = (state: GameState): { sent: Action[]; hub: Parameters<typeof pressKey>[0] } => {
		const sent: Action[] = [];
		return { sent, hub: { dispatch: (a) => { sent.push(a); }, getState: () => state } };
	};
	const press = (sport: Sport, kind: KeyKind, set = {}): { ok: boolean; sent: Action[] } => {
		const h = hubFor(sport === 'volleyball' ? added('volleyball') : soccer());
		return { ok: pressKey(h.hub, kind, set), sent: h.sent };
	};
	it('a stub sport alerts on its clock and sends nothing', () => {
		expect(press('volleyball', 'clock')).toEqual({ ok: false, sent: [] });
		expect(press('volleyball', 'clockAdjust', { seconds: 60 })).toEqual({ ok: false, sent: [] });
	});
	it('a stub sport still toggles the bug', () => {
		expect(press('volleyball', 'visibility')).toEqual({ ok: true, sent: [{ type: 'visible' }] });
	});
	it('dryRun withholds an action that changes nothing', () => {
		SPORT_KEYS.volleyball = { ...SPORT_KEYS.volleyball, faces: { period: () => ({ bg: '', fg: '', top: '', main: '' }) }, action: () => ({ type: 'period', step: 1 }) };
		expect(press('volleyball', 'period')).toEqual({ ok: false, sent: [] });
	});
	it('without dryRun a no-change action is still sent', () => {
		SPORT_KEYS.volleyball = { ...SPORT_KEYS.volleyball, dryRun: false, faces: { period: () => ({ bg: '', fg: '', top: '', main: '' }) }, action: () => ({ type: 'period', step: 1 }) };
		expect(press('volleyball', 'period').ok).toBe(true);
	});
	it('soccer still refuses a clock press outside timed periods', () => {
		const s = { ...soccer(), period: 'ER' } as GameState;
		const h = hubFor(s);
		expect(pressKey(h.hub, 'clock', {})).toBe(false);
	});
});
