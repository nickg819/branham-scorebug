import { parseAction } from '../shared/actions';
import { clockRemaining, fmtClock, periodLabel } from '../shared/rules';
import type { Action, BasketballState, GameState, Team, TimeoutKind } from '../shared/types';

export type KeyKind = 'score' | 'foul' | 'timeout' | 'clock' | 'period' | 'visibility' | 'note' | 'doubleFoul';

export type KeySettings = { team?: Team; delta?: number | string; kind?: TimeoutKind; text?: string; noteTeam?: Team | 'none' };

export interface KeySpec { bg: string; fg: string; top: string; main: string; bottom?: string; highlight?: string }

const NEUTRAL = '#1b1c20';
const WHITE = '#ffffff';
const GOLD = '#f5c518';
const NOTE_CHARS = 12;

const spec = (bg: string, top: string, main: string, bottom?: string, highlight?: string): KeySpec =>
	({ bg, fg: WHITE, top, main, bottom, highlight });

const signed = (d: number | string | undefined): string | undefined =>
	d === undefined || Number.isNaN(Number(d)) ? undefined : Number(d) > 0 ? `+${Number(d)}` : String(Number(d));

type Builder = (set: KeySettings, s: BasketballState, now: number) => KeySpec;

// team-bound keys show a placeholder until the inspector sets a team
const forTeam = (label: string, build: (t: Team, set: KeySettings, s: BasketballState) => KeySpec): Builder =>
	(set, s) => (set.team === 'home' || set.team === 'away' ? build(set.team, set, s) : spec(NEUTRAL, label, '?'));

const BUILDERS: Record<KeyKind, Builder> = {
	score: forTeam('SCORE', (t, set, s) => spec(s.teams[t].color, s.teams[t].short, String(s.scores[t].score), signed(set.delta))),
	foul: forTeam('FOUL', (t, set, s) => {
		const hot = s.scores[t].fouls >= s.rules.bonusAt;
		return spec(s.teams[t].color, `${s.teams[t].short} FOUL`, String(s.scores[t].fouls), signed(set.delta), hot ? GOLD : undefined);
	}),
	timeout: forTeam('TIMEOUT', (t, set, s) => {
		const kind = set.kind ?? '60';
		return spec(s.teams[t].color, `${s.teams[t].short} ${kind}s`, String(kind === '60' ? s.scores[t].to60 : s.scores[t].to30));
	}),
	clock: (_set, s, now) => {
		const running = s.clock.runningSince !== null;
		return spec(running ? '#1f7a3a' : '#7a1f1f', 'CLOCK', fmtClock(clockRemaining(s.clock, now)), running ? 'RUNNING' : 'STOPPED');
	},
	period: (_set, s) => spec(NEUTRAL, 'PERIOD', periodLabel(s.period, s.rules.periods), 'NEXT'),
	visibility: (_set, s) => spec(s.visible ? '#1f7a3a' : '#3a3b42', 'BUG', s.visible ? 'LIVE' : 'HIDDEN'),
	note: (set, s) => {
		const bg = set.noteTeam === 'home' || set.noteTeam === 'away' ? s.teams[set.noteTeam].color : NEUTRAL;
		return spec(bg, 'NOTE', typeof set.text === 'string' && set.text ? set.text.slice(0, NOTE_CHARS) : 'NOTE');
	},
	doubleFoul: () => spec(NEUTRAL, 'DOUBLE', 'FOUL'),
};

// soccer keys come later; a soccer state gets an inert face
const SOCCER_FACE: KeySpec = spec(NEUTRAL, 'SOCCER', '--');

export function keySpecFor(kind: KeyKind, settings: KeySettings, s: GameState, now: number): KeySpec {
	return s.sport === 'basketball' ? BUILDERS[kind](settings, s, now) : SOCCER_FACE;
}

const esc = (t: string): string =>
	t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

const FONT = "font-family=\"'Barlow Condensed', Arial, sans-serif\" font-weight=\"700\" text-anchor=\"middle\"";

const label = (fg: string, y: number, size: number, text: string): string =>
	`<text x="72" y="${y}" font-size="${size}" fill="${fg}" ${FONT}>${esc(text)}</text>`;

const USABLE = 128;
const CHAR_EM = 0.62; // Arial's average character width; the key may fall back to Arial

// long text shrinks so it stays inside the key
const fitSize = (t: string, max: number): number => Math.max(12, Math.min(max, Math.floor(USABLE / (CHAR_EM * Math.max(1, t.length)))));
export const mainSize = (t: string): number => fitSize(t, 64);
export const labelSize = (t: string): number => fitSize(t, 26);

export function renderKeySvg(k: KeySpec): string {
	const frame = k.highlight ? `<rect x="4" y="4" width="136" height="136" fill="none" stroke="${k.highlight}" stroke-width="8"/>` : '';
	const body = [
		label(k.fg, 34, labelSize(k.top), k.top),
		label(k.fg, 94, mainSize(k.main), k.main),
		k.bottom ? label(k.highlight ?? k.fg, 130, labelSize(k.bottom), k.bottom) : '',
	].join('');
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><rect width="144" height="144" fill="${esc(k.bg)}"/>${frame}${body}</svg>`;
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const TEAMS: readonly string[] = ['home', 'away'];

function candidate(kind: KeyKind, set: KeySettings): unknown {
	const delta = set.delta === undefined ? undefined : Number(set.delta);
	switch (kind) {
		case 'score': return { type: 'score', team: set.team, delta };
		case 'foul': return { type: 'foul', team: set.team, delta };
		case 'timeout': return { type: 'useTimeout', team: set.team, kind: set.kind === undefined ? undefined : String(set.kind) };
		case 'clock': return { type: 'clockToggle' };
		case 'period': return { type: 'period', step: 1 };
		case 'visibility': return { type: 'visible' };
		case 'note': return set.text?.trim() ? { type: 'note', text: set.text, team: TEAMS.includes(set.noteTeam ?? '') ? set.noteTeam : 'none' } : null;
		case 'doubleFoul': return { type: 'doubleFoul' };
	}
}

// null when settings are incomplete or out of range
export function actionFor(kind: KeyKind, settings: KeySettings): Action | null {
	return parseAction(candidate(kind, settings));
}

// one press = one dispatch; false means the key shows an alert instead
export function pressKey(hub: { dispatch(a: Action): void }, kind: KeyKind, settings: KeySettings): boolean {
	const action = actionFor(kind, settings);
	if (!action) return false;
	hub.dispatch(action);
	return true;
}
