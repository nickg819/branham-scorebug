import type { Clock, Design, BasketballState, Rules, Team, TeamInfo, TeamState } from './types';

export function other(team: Team): Team {
	return team === 'home' ? 'away' : 'home';
}

export function fmtClock(ms: number): string {
	if (ms >= 60000) {
		const s = Math.floor(ms / 1000);
		return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
	}
	return (Math.floor(Math.max(0, ms) / 100) / 10).toFixed(1);
}

// 'M:SS', 'M:SS.d' or plain seconds -> ms; null if invalid
export function parseClock(text: string): number | null {
	const m = String(text).trim().match(/^(?:(\d+):)?(\d+(?:\.\d)?)$/);
	return m ? Math.round(((Number(m[1]) || 0) * 60 + Number(m[2])) * 1000) : null;
}

const ORDINALS = ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH'];

export function periodLabel(period: number, periods: number, long = false): string {
	if (period > periods) return period - periods === 1 ? 'OT' : `${period - periods}OT`;
	const ord = ORDINALS[period - 1] ?? `${period}TH`;
	if (!long) return ord;
	const unit = periods === 4 ? 'QTR' : periods === 2 ? 'HALF' : 'PER';
	return `${ord} ${unit}`;
}

function freshTeam(rules: Rules): TeamState {
	return { score: 0, fouls: 0, to60: rules.to60, to30: rules.to30, bonus: 'auto' };
}

export function freshGame(rules: Rules, teams: Record<Team, TeamInfo>, design: Design): BasketballState {
	return {
		version: 1,
		sport: 'basketball',
		design,
		rules,
		teams,
		scores: { home: freshTeam(rules), away: freshTeam(rules) },
		period: 1,
		clock: { remainingMs: rules.periodMin * 60000, runningSince: null },
		visible: true,
		note: { text: '', team: 'none', until: null },
	};
}

export function inBonus(s: BasketballState, team: Team): boolean {
	const mode = s.scores[team].bonus;
	return mode === 'on' || (mode === 'auto' && s.scores[other(team)].fouls >= s.rules.bonusAt);
}

// timeouts a team has in all: regulation plus the extra 60s each overtime adds
export function timeoutTotals(s: BasketballState): { to60: number; to30: number } {
	const ots = Math.max(0, s.period - s.rules.periods);
	return { to60: s.rules.to60 + ots * s.rules.otTimeouts, to30: s.rules.to30 };
}

export function clockRemaining(c: Clock, now: number): number {
	if (c.runningSince === null) return c.remainingMs;
	return Math.max(0, c.remainingMs - (now - c.runningSince));
}

// clock text for pages; the clamp guards against clock skew running it past the hub's value
export function shownClock(c: Clock, now: number): string {
	return fmtClock(Math.min(c.remainingMs, clockRemaining(c, now)));
}
