import { BRANHAM, NFHS } from '../../shared/constants';
import { DEFAULT_PACK } from '../../shared/gamepack';
import { freshGame } from '../../shared/rules';
import type { Design, GamePack, BasketballState, Rules, Team, TeamInfo } from '../../shared/types';
import { packTitle } from '../pack';

// a cleaned logo: PNG bytes for the pack, an object URL for the page
export interface LogoResult {
	bytes: Uint8Array;
	url: string;
}

export interface TeamDraft {
	info: TeamInfo; // info.logo is unused here; the logo lives in `logo`
	logo: LogoResult | null;
}

export interface GameDraft {
	design: Design;
	rules: Rules;
	date: string;
	level: string;
}

export interface SetupModel {
	teams: Record<Team, TeamDraft>;
	game: GameDraft;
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

export function initialModel(): SetupModel {
	const away = DEFAULT_PACK.teams.away;
	return {
		teams: {
			home: { info: { ...BRANHAM, logo: null }, logo: null },
			away: { info: { ...away, name: '', short: '', logo: null }, logo: null },
		},
		game: { design: DEFAULT_PACK.design, rules: { ...NFHS }, date: today(), level: '' },
	};
}

const upper = (s: string): string => s.trim().toUpperCase();

// names and short names as the bug and keys show them; blanks fall back so the preview never goes empty
function shownInfo(team: Team, d: TeamDraft): TeamInfo {
	const name = upper(d.info.name) || PLACEHOLDER[team].name;
	const short = upper(d.info.short) || PLACEHOLDER[team].short;
	return { ...d.info, name, short, logo: d.logo?.url ?? null };
}

export function toPack(m: SetupModel): GamePack {
	const team = (t: Team): GamePack['teams'][Team] => ({ ...shownInfo(t, m.teams[t]), logo: null });
	const teams = { home: team('home'), away: team('away') };
	return { version: 1, sport: 'basketball', design: m.game.design, title: packTitle(teams, m.game.level), rules: { ...m.game.rules }, teams };
}

export interface SampleScore {
	home: number;
	away: number;
}

// a mid-game look for the preview: sample score, 2nd period, clock stopped at 5:24
export function previewState(m: SetupModel, score: SampleScore): BasketballState {
	const teams = { home: shownInfo('home', m.teams.home), away: shownInfo('away', m.teams.away) };
	const s = freshGame({ ...m.game.rules }, teams, m.game.design);
	s.scores.home.score = score.home;
	s.scores.away.score = score.away;
	s.period = Math.min(2, s.rules.periods);
	s.clock = { remainingMs: 5 * 60000 + 24000, runningSince: null };
	return s;
}
