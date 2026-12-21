import { mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { copySiteAssets } from '../../rollup.config.mjs';
import { addedRules, initialModel, pickLevel, setAddedRules, toPack } from '../../src/setup/page/model';
import type { RulesOf } from '../../src/setup/page/sport-setup';
import { startKept, syncKept, tickKept, pressStep } from '../../src/setup/page/added-session';
import { SETUPS, addedSetup, sportChoices } from '../../src/setup/page/sports';
import { ADDED, addedModule } from '../../src/shared/added-sports';
import { parseGamePack } from '../../src/shared/gamepack';
import { BRANHAM, NEUTRAL_COLORS } from '../../src/shared/constants';
import type { AddedSport, TeamInfo } from '../../src/shared/types';

// the two packs the untouched page makes, copied from commit f1a1a58
const BASKETBALL_PACK = '{"version":1,"sport":"basketball","design":"c","title":"Branham vs Visitors","rules":{"periods":4,"periodMin":8,"otMin":4,"to60":3,"to30":2,"otTimeouts":1,"bonusAt":5,"foulReset":"quarter"},"teams":{"home":{"name":"BRANHAM","short":"BHS","color":"#151d41","dark":"#0b1029","accent":"#ffffff","logo":null},"away":{"name":"VISITORS","short":"VIS","color":"#4a4d5a","dark":"#2a2c33","accent":"#ffffff","logo":null}}}';
const SOCCER_PACK = '{"version":2,"sport":"soccer","design":"c","title":"Branham vs Visitors","rules":{"gameType":"regular","halfMin":40,"htMin":10,"otMin":10,"otPeriods":2},"teams":{"home":{"name":"BRANHAM","short":"BHS","color":"#151d41","dark":"#0b1029","accent":"#ffffff","logo":null},"away":{"name":"VISITORS","short":"VIS","color":"#4a4d5a","dark":"#2a2c33","accent":"#ffffff","logo":null}}}';

const ADDED_IDS: AddedSport[] = ['volleyball', 'baseball', 'football'];
const AWAY: TeamInfo = { name: 'VISITORS', short: 'VIS', ...NEUTRAL_COLORS, logo: null };
const TEAMS = { home: BRANHAM, away: AWAY };

describe('the sport list', () => {
	it('starts with Basketball and Soccer', () => {
		expect(sportChoices().slice(0, 2).map((c) => c.label)).toEqual(['Basketball', 'Soccer']);
	});

	it('offers only built sports: every added choice has a pack parser', () => {
		for (const c of sportChoices()) {
			if (c.id === 'basketball' || c.id === 'soccer') continue;
			expect(ADDED[c.id].parsePack).not.toBeNull();
		}
	});

	it('lists the five sports in order once they are ready', () => {
		const was = ADDED_IDS.map((id) => SETUPS[id].ready);
		ADDED_IDS.forEach((id) => { SETUPS[id].ready = true; });
		try {
			expect(sportChoices().map((c) => c.label)).toEqual(['Basketball', 'Soccer', 'Football', 'Volleyball', 'Baseball']);
		} finally {
			ADDED_IDS.forEach((id, i) => { SETUPS[id].ready = was[i]; });
		}
	});

	it('offers no sport that is not ready', () => {
		const ids = sportChoices().map((c) => c.id);
		for (const id of ADDED_IDS) expect(ids.includes(id)).toBe(SETUPS[id].ready);
	});

	it('names the plugin version each new sport needs', () => {
		expect(SETUPS.volleyball.hint).toBe('Volleyball needs Branham Scorebug plugin 1.2 or newer.');
		expect(SETUPS.baseball.hint).toBe('Baseball and softball need Branham Scorebug plugin 1.2 or newer.');
		expect(SETUPS.football.hint).toBe('Football and flag football need Branham Scorebug plugin 1.2 or newer.');
	});
});

describe('toPack', () => {
	it('keeps the basketball and soccer packs byte-identical', () => {
		const m = initialModel();
		expect(JSON.stringify(toPack(m))).toBe(BASKETBALL_PACK);
		m.game.sport = 'soccer';
		expect(JSON.stringify(toPack(m))).toBe(SOCCER_PACK);
	});

	it('makes a version 2 pack for each ready sport and mode, and the hub accepts it', () => {
		for (const c of sportChoices()) {
			if (c.id === 'basketball' || c.id === 'soccer') continue;
			const setup = addedSetup(c.id);
			for (const { mode } of setup.modes.length ? setup.modes : [{ mode: '' }]) {
				const m = initialModel();
				m.game.sport = c.id;
				if (mode) setAddedRules(m.game, c.id, setup.setMode(addedRules(m.game, c.id), mode));
				const pack = toPack(m);
				expect([pack.version, pack.sport]).toEqual([2, c.id]);
				expect(parseGamePack(JSON.parse(JSON.stringify(pack))).ok).toBe(true);
			}
		}
	});
});

describe('Level', () => {
	afterEach(() => vi.restoreAllMocks());

	it('runs setLevel for all three sports, so Level then Sport equals Sport then Level', () => {
		const spies = ADDED_IDS.map((id) => vi.spyOn(SETUPS[id], 'setLevel'));
		const a = initialModel();
		pickLevel(a.game, 'JV');
		a.game.sport = 'volleyball';
		const b = initialModel();
		b.game.sport = 'volleyball';
		pickLevel(b.game, 'JV');
		expect(a.game).toEqual(b.game);
		spies.forEach((s) => expect(s).toHaveBeenCalledWith(expect.anything(), 'JV'));
	});

	it('keeps what setLevel returns for the sport', () => {
		const m = initialModel();
		vi.spyOn(SETUPS.baseball, 'setLevel').mockReturnValue({ innings: 7 } as never);
		pickLevel(m.game, 'Varsity');
		expect(m.game.level).toBe('Varsity');
		expect(m.game.added.baseball).toEqual({ innings: 7 });
	});
});

// a ready volleyball with a countdown, to prove the preview keeps its state
const RULES: RulesOf<AddedSport> = addedSetup('volleyball').fresh();
const setup = {
	...addedSetup('volleyball'),
	ready: true,
	sample: (rules: RulesOf<AddedSport>, teams: typeof TEAMS, design: 'b' | 'c') =>
		({ ...addedModule('volleyball').fresh(rules, teams, design), clock: { remainingMs: 5000, runningSince: 1000 }, rules }),
};
const usable = setup as unknown as ReturnType<typeof addedSetup>;
const CHANGED: RulesOf<AddedSport> = JSON.parse(JSON.stringify({ ...RULES, changed: 1 }));
const realVolleyball = ADDED.volleyball;

describe('the kept preview state', () => {
	afterEach(() => { (ADDED as Record<string, unknown>).volleyball = realVolleyball; });

	it('starts from sample()', () => {
		const k = startKept(usable, RULES, TEAMS, 'c');
		expect(k.state.clock.remainingMs).toBe(5000);
	});

	it('keeps the state through team and design edits, and restarts on a rule change', () => {
		const first = startKept(usable, RULES, TEAMS, 'c');
		const played = { ...first, state: { ...first.state, note: { text: 'x', team: 'none' as const, until: null } } };
		const renamed = { ...TEAMS, away: { ...AWAY, name: 'WILLOW GLEN' } };
		const edited = syncKept(played, usable, RULES, renamed, 'b');
		expect(edited.state.note.text).toBe('x');
		expect(edited.state.teams.away.name).toBe('WILLOW GLEN');
		expect(edited.state.design).toBe('b');
		const changed = syncKept(played, usable, CHANGED, TEAMS, 'c');
		expect(changed.state.note.text).toBe('');
	});

	it('starts again when there is nothing kept', () => {
		expect(syncKept(null, usable, RULES, TEAMS, 'c').state.clock.remainingMs).toBe(5000);
	});

	it('runs a button through the reducer and returns the events', () => {
		const k = startKept(usable, RULES, TEAMS, 'c');
		const r = pressStep(k, () => [{ type: 'visible', value: false }], 0);
		expect(r.kept.state.visible).toBe(false);
		expect(r.events).toEqual([{ type: 'exit' }]);
	});

	it('sends tick to the sport, and a sport with no tick rule leaves the state as it was', () => {
		const seen: string[] = [];
		(ADDED as Record<string, unknown>).volleyball = { ...realVolleyball, reduce: (s: unknown, a: { type: string }) => { seen.push(a.type); return { state: s, events: [] }; } };
		const k = startKept(usable, RULES, TEAMS, 'c');
		const r = tickKept(k, 0);
		expect(seen).toEqual(['tick']);
		expect(r.kept.state).toBe(k.state);
		expect(r.events).toEqual([]);
	});

	it.each(ADDED_IDS)('%s: the preview keeps going through tick', (sport) => {
		const m = addedSetup(sport);
		const k = startKept(m, m.fresh(), TEAMS, 'c');
		const r = tickKept(k, 0);
		expect(r.kept.state.sport).toBe(sport);
		expect(Array.isArray(r.events)).toBe(true);
	});
});

describe('copySiteAssets', () => {
	it('skips a missing optional still, copies one that exists, and fails on a missing tracked still', () => {
		const root = mkdtempSync(path.join(tmpdir(), 'assets-'));
		try {
			const stills = path.join(root, 'backgrounds');
			const out = path.join(root, 'js');
			mkdirSync(stills);
			for (const f of ['gym-palo-alto.webp', 'soccer-field.webp', 'branham-football.webp', 'branham-baseball.webp', 'branham-volleyball.webp']) writeFileSync(path.join(stills, f), 'x');
			expect(() => copySiteAssets(stills, out)).not.toThrow();
			expect(existsSync(path.join(out, 'softball.webp'))).toBe(false);
			writeFileSync(path.join(stills, 'softball.webp'), 'x');
			copySiteAssets(stills, out);
			expect(existsSync(path.join(out, 'softball.webp'))).toBe(true);
			rmSync(path.join(stills, 'soccer-field.webp'));
			expect(() => copySiteAssets(stills, out)).toThrow();
			for (const css of ['bug', 'soccer', 'volleyball', 'baseball', 'football']) expect(existsSync(path.join(out, `${css}.css`))).toBe(true);
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});
});
