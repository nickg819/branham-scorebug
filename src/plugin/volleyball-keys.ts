import { shownCountdown } from '../shared/countdown';
import type { Team } from '../shared/types';
import { phaseOf, points, server, setsWon as wonBy } from '../shared/volleyball/rules';
import type { VbCall, VbCardKind, VolleyballState } from '../shared/volleyball/types';
import { centerView } from '../shared/volleyball/view';
import { adjustLabel, amount, forTeam, NEUTRAL, signed, spec, WHITE, type Builder, type KeyKind, type KeySettings, type SportKeys } from './keyspec';

// the key kinds and settings of volleyball; step arrives as text from the inspector
export type VolleyballKind = 'call' | 'vbCard' | 'sub' | 'serve' | 'setsWon' | 'setNumber';
export type VolleyballSettings = { call?: VbCall; vbCard?: VbCardKind; step?: 1 | -1 | '1' | '-1' };

const YELLOW = '#f7d117';
const RED = '#e0262f';
const GREEN = '#1f7a3a';
const STOPPED = '#7a1f1f';

// label on the key, an optional small line, and the frame color
const CARD_FACE: Record<VbCardKind, { main: string; bottom?: string; frame: string }> = {
	yellow: { main: 'YELLOW', frame: YELLOW },
	red: { main: 'RED', frame: RED },
	dq: { main: 'DQ', frame: RED },
	delayW: { main: 'WARNING', bottom: 'DELAY', frame: YELLOW },
	delayP: { main: 'PENALTY', bottom: 'DELAY', frame: RED },
};

const isCall = (c: unknown): c is VbCall => c === 'ace' || c === 'kill' || c === 'block';
const isCard = (c: unknown): c is VbCardKind => typeof c === 'string' && Object.hasOwn(CARD_FACE, c);
const stepOf = (set: KeySettings): 1 | -1 | null => {
	const n = set.step === undefined ? NaN : Number(set.step);
	return n === 1 || n === -1 ? n : null;
};

const current = (s: VolleyballState) => s.sets[s.cur];

const score = forTeam<VolleyballState>('SCORE', (t, set, s) => {
	const d = amount(set);
	if (d !== 1 && d !== -1) return spec(NEUTRAL, 'SCORE', '?', 'USE +1/-1');
	return spec(s.teams[t].color, s.teams[t].short, String(points(current(s), t)), signed(d));
});

const timeout = forTeam<VolleyballState>('TIMEOUT', (t, _set, s) =>
	spec(s.teams[t].color, `${s.teams[t].short} TO`, String(Math.max(0, s.rules.toPerSet - current(s).to[t]))));

const clock: Builder<VolleyballState> = (_set, s, now) => {
	const counting = s.timeout !== null || phaseOf(s) === 'break';
	const time = centerView(s, now, 'b').time;
	if (!counting) return spec(NEUTRAL, 'CLOCK', time);
	const running = s.clock.runningSince !== null && shownCountdown(s.clock, now) !== '0:00';
	return spec(running ? GREEN : STOPPED, s.timeout ? `${s.teams[s.timeout].short} TO` : 'CLOCK', time, running ? 'RUNNING' : 'STOPPED');
};

const period: Builder<VolleyballState> = (_set, s) => {
	const phase = phaseOf(s);
	return spec(NEUTRAL, 'PERIOD', phase === 'break' ? 'NEXT SET' : phase === 'final' ? 'FINAL' : `SET ${s.cur + 1}`);
};

const call = forTeam<VolleyballState>('CALL', (t, set, s) =>
	isCall(set.call) ? spec(s.teams[t].color, s.teams[t].short, set.call.toUpperCase()) : spec(NEUTRAL, 'CALL', '?'));

const vbCard = forTeam<VolleyballState>('CARD', (t, set, s) => {
	if (!isCard(set.vbCard)) return spec(NEUTRAL, 'CARD', '?');
	const f = CARD_FACE[set.vbCard];
	return spec(s.teams[t].color, s.teams[t].short, f.main, f.bottom, f.frame);
});

const sub = forTeam<VolleyballState>('SUB', (t, set, s) => {
	const step = stepOf(set);
	if (step === null) return spec(NEUTRAL, 'SUB', '?');
	return spec(s.teams[t].color, `${s.teams[t].short} SUB`, `${current(s).subs[t]}/${s.rules.subsPerSet}`, signed(step));
});

const setsWon = forTeam<VolleyballState>('SETS WON', (t, set, s) => {
	const step = stepOf(set);
	if (step === null) return spec(NEUTRAL, 'SETS WON', '?');
	return spec(s.teams[t].color, `${s.teams[t].short} SETS`, String(wonBy(s, t)), signed(step));
});

const setNumber: Builder<VolleyballState> = (set, s) => {
	const step = stepOf(set);
	return step === null ? spec(NEUTRAL, 'SET NO.', '?') : spec(NEUTRAL, 'SET NO.', String(s.cur + 1), signed(step));
};

// the break between sets is the only time that can be set
const clockAdjust: Builder<VolleyballState> = (set, s, now) =>
	spec(NEUTRAL, 'BREAK', phaseOf(s) === 'break' ? shownCountdown(s.clock, now) : '-', adjustLabel(set.seconds));

const serve = forTeam<VolleyballState>('SERVE', (t, _set, s) => {
	const lit = server(current(s)) === t;
	return spec(s.teams[t].color, s.teams[t].short, 'SERVE', lit ? 'SERVING' : undefined, lit ? WHITE : undefined);
});

// team-bound actions; a missing team is rejected by the parser
function withTeam(set: KeySettings, a: Record<string, unknown>): unknown {
	return { ...a, team: set.team as Team };
}

// a key that steps up or down; null until its amount is chosen
function stepped(set: KeySettings, build: (step: 1 | -1) => unknown): unknown {
	const step = stepOf(set);
	return step === null ? null : build(step);
}

function action(kind: KeyKind, set: KeySettings, s?: VolleyballState): unknown {
	switch (kind) {
		case 'score': return amount(set) === 1 ? withTeam(set, { type: 'point' }) : amount(set) === -1 ? withTeam(set, { type: 'unpoint' }) : null;
		case 'timeout': return withTeam(set, { type: 'teamTimeout' });
		case 'period': return { type: 'period', step: 1 };
		case 'call': return isCall(set.call) ? withTeam(set, { type: 'vbCall', call: set.call, player: '' }) : null;
		case 'vbCard': return isCard(set.vbCard) ? withTeam(set, { type: 'vbCard', kind: set.vbCard, player: '', coach: false }) : null;
		case 'sub':
		case 'setsWon': return stepped(set, (step) => withTeam(set, { type: kind, step }));
		case 'setNumber': return s ? stepped(set, (step) => ({ type: 'setSet', index: s.cur + step })) : null;
		case 'serve': return withTeam(set, { type: 'serve' });
		default: return null;
	}
}

export const VOLLEYBALL_KEYS: SportKeys<VolleyballState> = {
	label: 'VOLLEYBALL',
	faces: { score, timeout, clock, clockAdjust, period, call, vbCard, sub, serve, setsWon, setNumber },
	action,
	dryRun: true,
};
