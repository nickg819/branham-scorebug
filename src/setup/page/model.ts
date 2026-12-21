import { BRANHAM, NFHS, SOCCER_NFHS } from '../../shared/constants';
import { isAdded } from '../../shared/added-sports';
import { DEFAULT_PACK } from '../../shared/gamepack';
import { freshGame } from '../../shared/rules';
import { freshSoccerGame } from '../../shared/soccer/rules';
import type { AddedSport, Design, GamePack, GameState, Rules, SoccerRules, Sport, Team, TeamInfo } from '../../shared/types';
import { emptyBroadcast, toShow, type BroadcastDraft } from '../broadcast';
import { packTitle } from '../pack';
import type { RulesOf } from './sport-setup';
import { SETUPS, addedSetup, sportInfo, type Sample } from './sports';

export type { Sample } from './sports';

// a cleaned logo: PNG bytes for the pack, an object URL for the page
export interface LogoResult {
	bytes: Uint8Array;
	url: string;
	mark?: Uint8Array; // the logo without its circle, kept when the circle follows the team colors
}

export interface TeamDraft {
	info: TeamInfo; // info.logo is unused here; the logo lives in `logo`
	logo: LogoResult | null;
}

// every sport's rules stay in the draft, so switching sport loses no edits
export interface GameDraft {
	sport: Sport;
	design: Design;
	rules: Rules;
	soccerRules: SoccerRules;
	added: { [K in AddedSport]: RulesOf<K> };
	date: string;
	level: string;
}

export interface SetupModel {
	teams: Record<Team, TeamDraft>;
	game: GameDraft;
	broadcast: BroadcastDraft;
}

const PLACEHOLDER: Record<Team, { name: string; short: string }> = {
	home: { name: BRANHAM.name, short: BRANHAM.short },
	away: { name: DEFAULT_PACK.teams.away.name, short: DEFAULT_PACK.teams.away.short },
};

// yyyy-mm-dd in local time
export function today(d = new Date()): string {
	const p = (n: number): string => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const freshAdded = (): GameDraft['added'] => ({
	volleyball: SETUPS.volleyball.fresh(),
	baseball: SETUPS.baseball.fresh(),
	football: SETUPS.football.fresh(),
});

// the draft's rules for one added sport, with the sports unioned
export const addedRules = (g: GameDraft, sport: AddedSport): RulesOf<AddedSport> => g.added[sport];

export function setAddedRules(g: GameDraft, sport: AddedSport, rules: RulesOf<AddedSport>): void {
	(g.added as Record<AddedSport, RulesOf<AddedSport>>)[sport] = rules;
}

// every added sport takes the level, so the order of Level and Sport does not matter
export function pickLevel(g: GameDraft, level: string): void {
	g.level = level;
	for (const sport of Object.keys(g.added) as AddedSport[]) setAddedRules(g, sport, addedSetup(sport).setLevel(addedRules(g, sport), level));
}

export function initialModel(): SetupModel {
	const away = DEFAULT_PACK.teams.away;
	return {
		teams: {
			home: { info: { ...BRANHAM, logo: null }, logo: null },
			away: { info: { ...away, name: '', short: '', logo: null }, logo: null },
		},
		game: { sport: 'basketball', design: DEFAULT_PACK.design, rules: { ...NFHS }, soccerRules: { ...SOCCER_NFHS }, added: freshAdded(), date: today(), level: '' },
		broadcast: emptyBroadcast(),
	};
}

const upper = (s: string): string => s.trim().toUpperCase();

// names and short names as the bug and keys show them; blanks fall back so the preview never goes empty
function shownInfo(team: Team, d: TeamDraft): TeamInfo {
	const { mascot: typed, ...info } = d.info;
	const mascot = upper(typed ?? '');
	const name = upper(d.info.name) || PLACEHOLDER[team].name;
	const short = upper(d.info.short) || PLACEHOLDER[team].short;
	return { ...info, name, short, ...(mascot && { mascot }), logo: d.logo?.url ?? null };
}

// both teams as the bug shows them
export const shownTeams = (m: SetupModel): Record<Team, TeamInfo> => ({ home: shownInfo('home', m.teams.home), away: shownInfo('away', m.teams.away) });

export function toPack(m: SetupModel): GamePack {
	const show = toShow(m.broadcast, m.game.date);
	return show ? { ...sportPack(m), show } : sportPack(m);
}

function sportPack(m: SetupModel): GamePack {
	const team = (t: Team): GamePack['teams'][Team] => ({ ...shownInfo(t, m.teams[t]), logo: null });
	const teams = { home: team('home'), away: team('away') };
	const { sport, design, level } = m.game;
	const title = packTitle(teams, level);
	if (isAdded(sport)) return { version: 2, sport, design, title, rules: { ...addedRules(m.game, sport) }, teams } as GamePack; // the sport and its rules agree
	if (sport === 'soccer') return { version: 2, sport, design, title, rules: { ...m.game.soccerRules }, teams };
	return { version: 1, sport, design, title, rules: { ...m.game.rules }, teams };
}

export const sampleFor = (sport: Sport): Sample => ({ ...sportInfo(sport).sample });

const SOCCER_CLOCK_MS = 23 * 60000 + 41000;
const BASKETBALL_CLOCK_MS = 5 * 60000 + 24000;

// a mid-game look for the preview: basketball 2nd period at 5:24, soccer 2nd half at 23:41; the clock is stopped
export function previewState(m: SetupModel, sample: Sample): GameState {
	const teams = shownTeams(m);
	if (isAdded(m.game.sport)) return addedSetup(m.game.sport).sample(addedRules(m.game, m.game.sport), teams, m.game.design);
	if (m.game.sport === 'soccer') {
		const s = freshSoccerGame({ ...m.game.soccerRules }, teams, m.game.design);
		s.scores.home.score = sample.home;
		s.scores.away.score = sample.away;
		s.scores.away.reds = sample.awayReds;
		s.period = '2H';
		s.clock = { remainingMs: SOCCER_CLOCK_MS, runningSince: null };
		return s;
	}
	const s = freshGame({ ...m.game.rules }, teams, m.game.design);
	s.scores.home.score = sample.home;
	s.scores.away.score = sample.away;
	s.period = Math.min(2, s.rules.periods);
	s.clock = { remainingMs: BASKETBALL_CLOCK_MS, runningSince: null };
	return s;
}
