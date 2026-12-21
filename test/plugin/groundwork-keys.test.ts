import { afterEach, describe, expect, it } from 'vitest';
import { BRANHAM, NEUTRAL_COLORS, NFHS, SOCCER_NFHS } from '../../src/shared/constants';
import { ADDED, addedModule } from '../../src/shared/added-sports';
import { freshGame } from '../../src/shared/rules';
import { freshSoccerGame } from '../../src/shared/soccer/rules';
import type { Action, AddedSport, GameState, TeamInfo } from '../../src/shared/types';
import { addedSetup } from '../../src/setup/page/sports';
import { actionFor, homeSport, keySpecFor, pressKey, SPORT_KEYS, type KeyKind } from '../../src/plugin/keys';
import type { SportKeys } from '../../src/plugin/keyspec';

const AWAY: TeamInfo = { name: 'VISITORS', short: 'VIS', ...NEUTRAL_COLORS, logo: null };
const teams = { home: BRANHAM, away: AWAY };
const basketball = (): GameState => freshGame(NFHS, teams, 'b');
const soccer = (): GameState => freshSoccerGame(SOCCER_NFHS, teams, 'b');
const added = (sport: AddedSport): GameState => addedModule(sport).fresh(addedSetup(sport).fresh(), teams, 'b');

const INERT = { bg: '#2a2b30', fg: '#8d8f9c', main: '-' };
const SHARED: KeyKind[] = ['visibility', 'note', 'horn'];
const ALL: KeyKind[] = ['score', 'foul', 'timeout', 'clock', 'period', 'visibility', 'note', 'doubleFoul', 'card', 'pk', 'final', 'clockAdjust'];
const UNSHARED = ALL.filter((k) => !SHARED.includes(k));
const SPORTS: AddedSport[] = ['volleyball', 'baseball', 'football'];
const SETTINGS = { team: 'home', delta: 1, seconds: 60, text: 'HI' } as const;

// a sport entry the test installs in the volleyball slot, with the module's reducer replaced when given; afterEach puts the real ones back
const savedKeys = { ...SPORT_KEYS };
const savedModules = { ...ADDED };
const face = () => ({ bg: '#123456', fg: '#fff', top: 'VB', main: 'TO' });
const fakeKeys = (over: Partial<SportKeys<never>> = {}): void => {
	(SPORT_KEYS as Record<string, unknown>).volleyball = { label: 'FAKEBALL', faces: {}, action: () => null, dryRun: true, ...over };
};
const fakeReduce = (reduce: (s: GameState) => GameState): void => {
	(ADDED as Record<string, unknown>).volleyball = { ...savedModules.volleyball, reduce: (s: GameState) => ({ state: reduce(s), events: [] }) };
};

afterEach(() => {
	Object.assign(SPORT_KEYS, savedKeys);
	Object.assign(ADDED, savedModules);
});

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
});

// holds whether a sport is built or not
describe.each(SPORTS)('%s keys', (sport) => {
	const has = (kind: KeyKind): boolean => SPORT_KEYS[sport].faces[kind] !== undefined;

	it('draws an inert face for a kind it has no face for, and a live one for a kind it has', () => {
		for (const kind of UNSHARED) {
			const k = keySpecFor(kind, { team: 'home' }, added(sport), 0);
			expect(k.bg === INERT.bg && k.main === INERT.main).toBe(!has(kind));
			if (!has(kind)) expect(k.top).toBe(SPORT_KEYS[homeSport(kind)].label);
		}
	});
	it('presses nothing on a kind it has no face for', () => {
		const sent: Action[] = [];
		const hub = { dispatch: (a: Action) => { sent.push(a); }, getState: () => added(sport) };
		for (const kind of UNSHARED.filter((k) => !has(k))) {
			expect(actionFor(kind, SETTINGS, sport, added(sport))).toBeNull();
			expect(pressKey(hub, kind, SETTINGS)).toBe(false);
		}
		expect(sent).toEqual([]);
	});
	it('always draws and presses visibility and note', () => {
		expect(keySpecFor('visibility', {}, added(sport), 0).main).toBe('LIVE');
		expect(keySpecFor('note', { text: 'HI' }, added(sport), 0).main).toBe('HI');
		expect(actionFor('visibility', {}, sport)).toEqual({ type: 'visible' });
		expect(actionFor('note', { text: 'HI' }, sport)).toEqual({ type: 'note', text: 'HI', team: 'none' });
	});
});

// a fake entry keeps the behavior covered after every sport has its own faces
describe('a sport entry with no faces', () => {
	it('draws an inert face for every kind but visibility and note', () => {
		fakeKeys();
		for (const kind of UNSHARED) {
			const k = keySpecFor(kind, { team: 'home' }, added('volleyball'), 0);
			expect(k.bg).toBe(INERT.bg);
			expect(k.top).toBe(SPORT_KEYS[homeSport(kind)].label);
		}
		expect(keySpecFor('visibility', {}, added('volleyball'), 0).main).toBe('LIVE');
		expect(keySpecFor('note', { text: 'HI' }, added('volleyball'), 0).main).toBe('HI');
	});
	it('has no clock, so its clock keys press nothing even when its action would answer', () => {
		fakeKeys({ action: () => ({ type: 'visible' }) });
		expect(actionFor('clock', {}, 'volleyball')).toBeNull();
		expect(actionFor('clockAdjust', { seconds: 60 }, 'volleyball')).toBeNull();
		expect(actionFor('score', { team: 'home', delta: 1 }, 'volleyball')).toBeNull();
	});
});

describe('a sport adds a kind with only its own files', () => {
	it('draws the shared kind in its own style and the new kind elsewhere as inert', () => {
		fakeKeys({ faces: { timeout: face, zzFake: face } as never });
		expect(keySpecFor('timeout', {}, added('volleyball'), 0).top).toBe('VB');
		expect(keySpecFor('timeout', {}, soccer(), 0).top).toBe('BASKETBALL');
		expect(keySpecFor('zzFake' as KeyKind, {}, soccer(), 0).top).toBe('FAKEBALL');
		expect(keySpecFor('zzFake' as KeyKind, {}, basketball(), 0).top).toBe('FAKEBALL');
	});
});

describe('actionFor', () => {
	it('keeps the shared actions in every sport that has them', () => {
		expect(actionFor('visibility', {}, 'volleyball')).toEqual({ type: 'visible' });
		expect(actionFor('note', { text: 'HI' }, 'football')).toEqual({ type: 'note', text: 'HI', team: 'none' });
		expect(actionFor('clock', {}, 'soccer')).toEqual({ type: 'clockToggle' });
	});
});

describe('pressKey', () => {
	const hubFor = (state: GameState): { sent: Action[]; hub: Parameters<typeof pressKey>[0] } => {
		const sent: Action[] = [];
		return { sent, hub: { dispatch: (a) => { sent.push(a); }, getState: () => state } };
	};
	const press = (state: GameState, kind: KeyKind, set = {}): { ok: boolean; sent: Action[] } => {
		const h = hubFor(state);
		return { ok: pressKey(h.hub, kind, set), sent: h.sent };
	};
	const noChange = (): void => {
		fakeKeys({ faces: { period: face } as never, action: () => ({ type: 'period', step: 1 }) });
		fakeReduce((s) => s);
	};

	it('a sport with no clock face alerts on its clock and sends nothing', () => {
		fakeKeys();
		expect(press(added('volleyball'), 'clock')).toEqual({ ok: false, sent: [] });
		expect(press(added('volleyball'), 'clockAdjust', { seconds: 60 })).toEqual({ ok: false, sent: [] });
	});
	it('a sport with no faces still toggles the bug', () => {
		fakeKeys();
		expect(press(added('volleyball'), 'visibility')).toEqual({ ok: true, sent: [{ type: 'visible' }] });
	});
	it('dryRun withholds an action that changes nothing', () => {
		noChange();
		expect(press(added('volleyball'), 'period')).toEqual({ ok: false, sent: [] });
	});
	it('dryRun sends an action that changes the state', () => {
		fakeKeys({ faces: { period: face } as never, action: () => ({ type: 'period', step: 1 }) });
		fakeReduce((s) => ({ ...s, visible: !s.visible }));
		expect(press(added('volleyball'), 'period').ok).toBe(true);
	});
	it('without dryRun a no-change action is still sent', () => {
		noChange();
		(SPORT_KEYS as Record<string, SportKeys<never>>).volleyball.dryRun = false;
		expect(press(added('volleyball'), 'period').ok).toBe(true);
	});
	it('soccer still refuses a clock press outside timed periods', () => {
		const s = { ...soccer(), period: 'ER' } as GameState;
		expect(press(s, 'clock').ok).toBe(false);
	});
});

describe('a layout key waits for its own sport', () => {
	const key = (kind: KeyKind, set: object, s = basketball()) => keySpecFor(kind, { sport: 'baseball', ...set }, s, 0);
	it('reads as itself, dimmed, while another sport is loaded', () => {
		expect(key('pitch', { pitch: 'ball' })).toMatchObject({ top: '0 OUTS', main: 'BALL', bottom: '0-0', bg: INERT.bg, fg: INERT.fg });
		expect(key('play', { play: 'single' })).toMatchObject({ main: 'SINGLE', bg: INERT.bg });
		expect(key('score', { team: 'home', delta: '1' })).toMatchObject({ main: '+1', bottom: '0', bg: INERT.bg });
	});
	it('says which game to load on its Next Period key', () => {
		expect(key('period', {})).toMatchObject({ top: 'LOAD A', main: 'BASEBALL', bottom: 'GAME' });
		expect(key('period', { step: '-1' })).toMatchObject({ top: 'INNING', main: 'PREV' });
	});
	it('never changes the loaded game', () => {
		const sent: Action[] = [];
		const hub = { dispatch: (a: Action) => { sent.push(a); }, getState: basketball };
		for (const kind of ['score', 'period', 'clock', 'clockAdjust'] as KeyKind[]) expect(pressKey(hub, kind, { sport: 'baseball', ...SETTINGS })).toBe(false);
		expect(sent).toEqual([]);
		expect(pressKey(hub, 'visibility', { sport: 'baseball' })).toBe(true);
	});
	it('draws every sport from every loaded game, and lights up in its own', () => {
		const games = [basketball(), soccer(), ...SPORTS.map(added)];
		for (const own of games) for (const s of games) {
			const k = keySpecFor('score', { sport: own.sport, team: 'home', delta: '1' }, s, 0);
			expect(k.bg === INERT.bg).toBe(own.sport !== s.sport);
		}
	});
});
