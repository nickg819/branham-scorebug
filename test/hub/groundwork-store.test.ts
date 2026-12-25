import { afterEach, describe, it, expect } from 'vitest';
import { ADDED, addedModule } from '../../src/shared/added-sports';
import { addedSetup } from '../../src/setup/page/sports';
import type { SportModule } from '../../src/shared/sport-module';
import type { AddedSport } from '../../src/shared/types';
import { restoreState } from '../../src/hub/store';
import type { SavedState } from '../../src/hub/store';
import { freshShow } from '../../src/shared/show';

const team = (name: string, short: string) => ({ name, short, color: '#112233', dark: '#001122', accent: '#ffffff', logo: null });
const teams = { home: team('BRANHAM', 'BRA'), away: team('VISITORS', 'VIS') };
const clock = { remainingMs: 10000, runningSince: 1000 };
const note = { text: 'HELLO', team: 'home', until: 99999 };

// state.json texts as the base version saves them
const BASKETBALL = JSON.stringify({
	savedAt: 4000,
	state: {
		version: 1, sport: 'basketball', design: 'c',
		rules: { periods: 4, periodMin: 8, otMin: 4, to60: 2, to30: 2, otTimeouts: 1, bonusAt: 7, foulReset: 'quarter' },
		teams,
		scores: {
			home: { score: 12, fouls: 3, to60: 1, to30: 2, bonus: 'auto' },
			away: { score: 9, fouls: 5, to60: 2, to30: 1, bonus: 'on' },
		},
		period: 2, clock, visible: true, note,
	},
});

const SOCCER = JSON.stringify({
	savedAt: 4000,
	state: {
		version: 1, sport: 'soccer', design: 'b',
		rules: { gameType: 'playoff', halfMin: 40, htMin: 10, otMin: 10, otPeriods: 2 },
		teams,
		scores: {
			home: { score: 1, yellows: 2, reds: 1, pk: ['make', 'miss', 'make'] },
			away: { score: 1, yellows: 0, reds: 0, pk: ['miss', 'make'] },
		},
		period: 'PK', pkFirst: 'away', pending: { home: '8 j. smith', away: '' },
		clock: { remainingMs: 0, runningSince: null }, visible: false, note: { text: '', team: 'none', until: null },
	},
});

const saved = (text: string): SavedState => JSON.parse(text) as SavedState;

describe('restoreState keeps every field', () => {
	it('basketball: only the clock pauses and the note hides', () => {
		const s = saved(BASKETBALL);
		const r = restoreState(s);
		// a game saved before 1.6 gets an empty player pick
		expect(r).toEqual({ ...s.state, clock: { remainingMs: 7000, runningSince: null }, note: { ...note, until: null }, show: freshShow(), pending: { home: '', away: '' } });
	});
	it('soccer mid-shootout comes back as saved', () => {
		const s = saved(SOCCER);
		expect(restoreState(s)).toEqual({ ...s.state, show: freshShow() });
	});
	it('keeps the broadcast content and slate, and takes down a lower third', () => {
		const s = saved(BASKETBALL);
		const content = { announcer: 'PAT LEE', startAt: null, messages: ['SENIOR NIGHT'], sponsors: [] };
		const show = { slate: 'weather', lower: { kind: 'announcer', index: 0, until: 9999 }, next: { message: 0, sponsor: 0 }, content };
		const r = restoreState({ ...s, state: { ...s.state, show } as unknown as SavedState['state'] });
		expect(r.show).toEqual({ ...show, lower: null, stat: null, stats: {}, autoCards: true, due: null, winter: false }); // saved before 1.7, so with no stats
	});
	it('a basketball state without scores throws', () => {
		const s = saved(BASKETBALL);
		delete (s.state as unknown as Record<string, unknown>).scores;
		expect(() => restoreState(s)).toThrow('state.json has no scores');
	});
	it('a soccer state without a kick list throws', () => {
		const s = saved(SOCCER);
		delete (s.state as unknown as { scores: { home: Record<string, unknown> } }).scores.home.pk;
		expect(() => restoreState(s)).toThrow('state.json has no home kicks');
	});
	it('an added sport state needs the shared parts', () => {
		const s = saved(BASKETBALL);
		const v = { ...s, state: { ...s.state, sport: 'volleyball' } } as unknown as SavedState;
		delete (v.state as unknown as Record<string, unknown>).scores;
		withModule('volleyball', { checkShape: () => undefined, restore: (s) => s });
		expect(restoreState(v).sport).toBe('volleyball');
		delete (v.state as unknown as Record<string, unknown>).rules;
		expect(() => restoreState(v)).toThrow('state.json has no rules');
	});
});

const SPORTS: AddedSport[] = ['volleyball', 'baseball', 'football'];
const realModules = { ...ADDED };

afterEach(() => { Object.assign(ADDED, realModules); });

// a sport entry the test installs; afterEach puts the real ones back
function withModule(sport: AddedSport, over: Partial<SportModule<AddedSport>>): void {
	(ADDED as Record<AddedSport, unknown>)[sport] = { ...realModules[sport], ...over };
}

const freshSaved = (sport: AddedSport): SavedState => {
	const state = addedModule(sport).fresh(addedSetup(sport).fresh(), { home: teams.home, away: teams.away }, 'b');
	return JSON.parse(JSON.stringify({ savedAt: 4000, state })) as SavedState;
};

describe('restoreState on added sports', () => {
	it.each(SPORTS)('%s: its own fresh state restores, and a state without rules throws', (sport) => {
		const s = freshSaved(sport);
		expect(restoreState(s).sport).toBe(sport);
		delete (s.state as unknown as Record<string, unknown>).rules;
		expect(() => restoreState(s)).toThrow('state.json has no rules');
	});

	it('calls the sport\'s own checkShape and lets its message through', () => {
		withModule('baseball', { checkShape: () => { throw new Error('state.json has no fake part'); } });
		expect(() => restoreState(freshSaved('baseball'))).toThrow('state.json has no fake part');
		expect(restoreState(freshSaved('football')).sport).toBe('football');
	});

	it('calls the sport\'s restore after the shared clock and note step', () => {
		withModule('football', { restore: (s) => ({ ...s, visible: false }) });
		const r = restoreState(freshSaved('football'));
		expect(r.visible).toBe(false);
		expect(r.clock.runningSince).toBeNull();
	});
});
