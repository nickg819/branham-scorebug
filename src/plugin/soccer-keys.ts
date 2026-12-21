import { isTimed, made, nextKicker, periodOf, shownSoccerClock } from '../shared/soccer/rules';
import type { CardKind, SoccerState, Team } from '../shared/types';
import {
	adjustLabel, amount, forTeam, inertFace, NEUTRAL, signed, spec, WHITE, type Builder, type KeyKind, type KeySettings,
	type SportKeys,
} from './keyspec';

const YELLOW = '#f7d117';
const RED = '#e0262f';
const GREEN = '#1f7a3a';
const STOPPED = '#7a1f1f';

const CARD_TOP: Record<CardKind, string> = { yellow: 'YELLOW', second: '2ND YEL', red: 'RED' };

const cardCount = (s: SoccerState, t: Team, kind: CardKind): number =>
	kind === 'yellow' ? s.scores[t].yellows : s.scores[t].reds;

const score = forTeam<SoccerState>('SCORE', (t, set, s) => {
	const d = Number(set.delta);
	if (d !== 1 && d !== -1) return spec(NEUTRAL, 'SCORE', '?', 'USE +1/-1');
	return spec(s.teams[t].color, s.teams[t].short, String(s.scores[t].score), signed(d));
});

const card = forTeam<SoccerState>('CARD', (t, set, s) => {
	const kind = set.cardKind ?? 'yellow';
	const frame = kind === 'red' ? RED : YELLOW;
	return spec(s.teams[t].color, `${s.teams[t].short} ${CARD_TOP[kind]}`, String(cardCount(s, t, kind)), undefined, frame);
});

const pk = forTeam<SoccerState>('PK', (t, set, s) => {
	if (s.rules.gameType !== 'playoff') return { ...inertFace('SOCCER'), top: 'NO PKs' };
	const taken = s.scores[t].pk.length;
	const up = nextKicker(s) === t && s.period === 'PK';
	const result = (set.pkResult ?? 'make').toUpperCase();
	return spec(s.teams[t].color, `${s.teams[t].short} PK`, `${made(s, t)}/${taken}`, result, up ? WHITE : undefined);
});

const clock: Builder<SoccerState> = (_set, s, now) => {
	const p = periodOf(s);
	if (!isTimed(p)) return spec(NEUTRAL, 'CLOCK', p.label);
	const running = s.clock.runningSince !== null;
	return spec(running ? GREEN : STOPPED, 'CLOCK', shownSoccerClock(s.clock, now), running ? 'RUNNING' : 'STOPPED');
};

const period: Builder<SoccerState> = (_set, s) => spec(NEUTRAL, 'PERIOD', periodOf(s).label, 'NEXT');

const clockAdjust: Builder<SoccerState> = (set, s, now) => {
	const p = periodOf(s);
	return spec(NEUTRAL, 'CLOCK', isTimed(p) ? shownSoccerClock(s.clock, now) : p.label, adjustLabel(set.seconds));
};

function action(kind: KeyKind, set: KeySettings): unknown {
	switch (kind) {
		case 'score': return amount(set) === -1 ? { type: 'score', team: set.team, delta: -1 } : amount(set) === 1 ? { type: 'goal', team: set.team, player: '' } : null;
		case 'card': return { type: 'card', team: set.team, kind: set.cardKind, player: '', coach: false };
		case 'pk': return set.pkResult === 'undo' ? { type: 'pkUndo', team: set.team } : { type: 'pk', team: set.team, result: set.pkResult };
		case 'period': return { type: 'period', step: 1 };
		case 'final': return { type: 'final' };
		default: return null;
	}
}

export const SOCCER_KEYS: SportKeys<SoccerState> = {
	label: 'SOCCER',
	faces: { score, card, pk, clock, period, clockAdjust, final: () => spec(NEUTRAL, 'END GAME', 'FINAL') },
	action,
	dryRun: false,
};
