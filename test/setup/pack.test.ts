import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { buildGamePack, packFileName, packTitle } from '../../src/setup/pack';
import { REMEMBER_KEY, rememberTeam, rememberedTeams, type Store } from '../../src/setup/remembered';
import { DEFAULT_PACK, parseGamePack } from '../../src/shared/gamepack';
import type { GamePack, TeamInfo } from '../../src/shared/types';

const DIR = 'Branham Scorebug Game';

function willowPack(): GamePack {
	const pack = structuredClone(DEFAULT_PACK);
	pack.title = 'Branham vs Willow Glen';
	pack.teams.away = { name: 'WILLOW GLEN', short: 'WG', color: '#b3122e', dark: '#620a19', accent: '#f0b323', logo: null };
	return pack;
}

const bytes = (...v: number[]): Uint8Array => new Uint8Array(v);

describe('buildGamePack', () => {
	it('round trips: game.json parses and logos are byte-equal', () => {
		const home = bytes(1, 2, 3);
		const away = bytes(137, 80, 78, 71, 9, 9);
		const files = unzipSync(buildGamePack(willowPack(), { home, away }));
		const parsed = parseGamePack(JSON.parse(strFromU8(files[`${DIR}/game.json`])));
		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		expect(parsed.pack.teams.away.name).toBe('WILLOW GLEN');
		expect(parsed.pack.teams.home.logo).toBe('logos/home.png');
		expect(parsed.pack.teams.away.logo).toBe('logos/away.png');
		expect(files[`${DIR}/logos/away.png`]).toEqual(away);
		expect(files[`${DIR}/logos/home.png`]).toEqual(home);
	});

	it('puts every entry under the pack folder', () => {
		const files = unzipSync(buildGamePack(willowPack(), { home: bytes(1), away: bytes(2) }));
		expect(Object.keys(files).every((k) => k.startsWith(`${DIR}/`))).toBe(true);
	});

	it('leaves out a missing logo and sets that team logo to null', () => {
		const files = unzipSync(buildGamePack(willowPack(), { home: bytes(1), away: null }));
		expect(files[`${DIR}/logos/away.png`]).toBeUndefined();
		const raw = JSON.parse(strFromU8(files[`${DIR}/game.json`]));
		expect(raw.teams.away.logo).toBeNull();
		expect(parseGamePack(raw).ok).toBe(true);
	});
});

describe('packFileName', () => {
	it('title-cases names and adds the date', () => {
		expect(packFileName(willowPack(), '2027-01-09')).toBe('Branham vs Willow Glen 2027-01-09.zip');
	});

	it('removes characters illegal on Mac or Windows', () => {
		const pack = willowPack();
		pack.teams.away.name = 'ST. FRANCIS/MOUNTAIN: VIEW';
		expect(packFileName(pack, '2027-01-09')).toBe('Branham vs St. Francis Mountain View 2027-01-09.zip');
	});

	it('leaves the date out when there is none and adds a level', () => {
		expect(packFileName(willowPack(), '')).toBe('Branham vs Willow Glen.zip');
		expect(packFileName(willowPack(), '2027-01-09', 'JV')).toBe('Branham vs Willow Glen JV 2027-01-09.zip');
	});

	it('packTitle matches the file name without date', () => {
		expect(packTitle(willowPack().teams, 'JV')).toBe('Branham vs Willow Glen JV');
	});
});

class MemStore implements Store {
	data = new Map<string, string>();
	full = false;
	limit = Infinity; // characters per value
	getItem(k: string): string | null { return this.data.get(k) ?? null; }
	setItem(k: string, v: string): void {
		if (this.full || v.length > this.limit) throw new DOMException('quota', 'QuotaExceededError');
		this.data.set(k, v);
	}
}

const team = (name: string): TeamInfo => ({ name, short: 'X', color: '#112233', dark: '#001122', accent: '#ffffff', logo: null });
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

describe('remembered teams', () => {
	it('keeps the mascot, and reads teams saved without one', () => {
		const s = new MemStore();
		rememberTeam({ ...team('MENLO-ATHERTON'), mascot: 'BEARS' }, null, s);
		rememberTeam(team('LYNBROOK'), null, s);
		expect(rememberedTeams(s).map((r) => r.team.mascot)).toEqual([undefined, 'BEARS']);
	});

	it('stores the most recent first, deduped by name ignoring case', () => {
		const s = new MemStore();
		rememberTeam(team('WILLOW GLEN'), PNG, s);
		rememberTeam(team('LYNBROOK'), null, s);
		rememberTeam(team('Willow Glen'), null, s);
		const list = rememberedTeams(s);
		expect(list.map((r) => r.team.name)).toEqual(['Willow Glen', 'LYNBROOK']);
		expect(list[0].logoDataUrl).toBeNull();
	});

	it('keeps 20 at most', () => {
		const s = new MemStore();
		for (let i = 0; i < 25; i++) rememberTeam(team(`TEAM ${i}`), null, s);
		const list = rememberedTeams(s);
		expect(list).toHaveLength(20);
		expect(list[0].team.name).toBe('TEAM 24');
	});

	it('uses the v1 key and keeps the logo data URL', () => {
		const s = new MemStore();
		rememberTeam(team('WILLOW GLEN'), PNG, s);
		expect(s.getItem(REMEMBER_KEY)).toContain('WILLOW GLEN');
		expect(REMEMBER_KEY).toBe('branham-setup-teams-v1');
		expect(rememberedTeams(s)[0].logoDataUrl).toBe(PNG);
	});

	it('loads a team saved before circles as it was, and keeps the bare logo of a newer one', () => {
		const s = new MemStore();
		s.setItem(REMEMBER_KEY, JSON.stringify([{ team: team('OLD'), logoDataUrl: PNG }]));
		expect(rememberedTeams(s)).toEqual([{ team: team('OLD'), logoDataUrl: PNG }]);
		const mark = PNG + 'AAAA';
		rememberTeam(team('NEW'), PNG, s, mark);
		expect(rememberedTeams(s)).toEqual([{ team: team('NEW'), logoDataUrl: PNG, markDataUrl: mark }, { team: team('OLD'), logoDataUrl: PNG }]);
	});

	it('reports a full store instead of throwing', () => {
		const s = new MemStore();
		s.full = true;
		expect(rememberTeam(team('WILLOW GLEN'), PNG, s)).toBe(false);
		expect(rememberedTeams(s)).toEqual([]);
	});

	it('drops the oldest entries when the store is nearly full', () => {
		const s = new MemStore();
		const big = PNG + 'A'.repeat(1000);
		for (let i = 0; i < 5; i++) rememberTeam(team(`TEAM ${i}`), big, s);
		s.limit = 3500;
		expect(rememberTeam(team('NEW'), big, s)).toBe(true);
		const names = rememberedTeams(s).map((r) => r.team.name);
		expect(names[0]).toBe('NEW');
		expect(names.length).toBeLessThan(6);
		expect(names[1]).toBe('TEAM 4');
	});

	it('ignores junk and bad entries', () => {
		const s = new MemStore();
		s.setItem(REMEMBER_KEY, 'not json');
		expect(rememberedTeams(s)).toEqual([]);
		s.setItem(REMEMBER_KEY, JSON.stringify([{ team: { name: 'X' } }, { team: team('OK'), logoDataUrl: 'https://x/y.png' }]));
		const list = rememberedTeams(s);
		expect(list.map((r) => r.team.name)).toEqual(['OK']);
		expect(list[0].logoDataUrl).toBeNull();
	});

	it('caps stored names to the game pack limits', () => {
		const s = new MemStore();
		const long = { ...team('A'.repeat(40)), short: 'ABCDEFGHIJ' };
		s.setItem(REMEMBER_KEY, JSON.stringify([{ team: long, logoDataUrl: null }]));
		const [r] = rememberedTeams(s);
		expect(r.team.name).toHaveLength(30);
		expect(r.team.short).toBe('ABCDEF');
	});

	it('works without any storage', () => {
		expect(rememberedTeams(null)).toEqual([]);
		expect(rememberTeam(team('A'), null, null)).toBe(false);
	});
});
