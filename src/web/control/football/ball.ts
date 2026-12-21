import { FIELDS } from '../../../shared/football/field';
import type { FootballState } from '../../../shared/football/types';
import type { Team } from '../../../shared/types';
import { button, card, h, label, nameBy, row, segmented, type Panel, type Post } from '../dom';
import { field, type Field } from '../field';
import { checkInt } from '../validate';
import { teamSelect, teamSeg } from './teamseg';
import { MAX_YARDS, playFacts, seriesButtons, situationLine, tryFacts } from './view';

const DOWNS: [string, string][] = [['1', '1st'], ['2', '2nd'], ['3', '3rd'], ['4', '4th']];
const TRIES: [string, string][] = [['1', '1 pt'], ['2', '2 pts']];
const HINT = {
	football: 'Gain moves the ball and sets the next down or a first down by itself. Negative yards for a loss.',
	flag: 'Flag football: the line to gain is the next zone line (own 20, midfield, opponent 20, goal). No kicking under CIF.',
};

// each team's Player box, read when a try is marked
export interface BallDeps {
	players: Record<Team, () => string>;
}

const relabeled = (f: Field, text: string): Field => {
	const b = f.root.querySelector('button');
	if (b) b.textContent = text;
	return f;
};

interface SpotForm { rows: HTMLElement[]; side: ReturnType<typeof teamSelect>; yard: HTMLInputElement }

// the side, the yard line and the two buttons; Enter in the box sets the spot only
function spotForm(state: () => FootballState | null, post: Post): SpotForm {
	const half = (): number => FIELDS[state()?.rules.mode ?? 'football'].len / 2;
	const side = teamSelect();
	const yard = Object.assign(h('input', 'num-in'), { type: 'text', inputMode: 'numeric', placeholder: 'yd' });
	const err = h('span', 'err');
	err.setAttribute('role', 'alert');
	const send = (first: boolean) => (): void => {
		const r = checkInt(yard.value, 0, half());
		err.textContent = r.ok ? '' : r.error;
		if (r.ok) post({ type: 'spot', side: side.root.value as Team, yard: r.value, first });
	};
	yard.addEventListener('input', () => { err.textContent = ''; });
	yard.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(false)(); });
	const lbl = label('Ball on');
	nameBy(yard, lbl);
	nameBy(side.root, lbl);
	const rows = [row(lbl, side.root, yard), row(button('Set spot', send(false)), button('1st down here', send(true))), row(err)];
	return { rows, side, yard };
}

function spotRow(state: () => FootballState | null, post: Post): { rows: HTMLElement[]; show(s: FootballState): void } {
	const { rows, side, yard } = spotForm(state, post);
	let key = '';
	return {
		rows,
		show(s) {
			side.names(s);
			const f = FIELDS[s.rules.mode];
			const p = Math.round(s.ball.p);
			const next = `${s.ball.off} ${p} ${f.len}`;
			if (next === key || document.activeElement === yard || document.activeElement === side.root) return;
			key = next;
			side.root.value = p <= f.len / 2 ? s.ball.off : s.ball.off === 'home' ? 'away' : 'home';
			yard.value = String(p <= f.len / 2 ? p : f.len - p);
		},
	};
}

function playRows(post: Post): { rows: HTMLElement[]; next: HTMLButtonElement; gain: Field } {
	const gain = relabeled(field('yds', (t) => checkInt(t, -MAX_YARDS, MAX_YARDS), (yards) => { gain.input.value = ''; post({ type: 'gain', yards }); }), 'Gain');
	const gl = label('Gain');
	nameBy(gain.input, gl);
	const next = button('Next down', () => post({ type: 'nextDown' }));
	return { rows: [row(gl, gain.root, next)], next, gain };
}

interface Try { rows: HTMLElement[]; update(s: FootballState): void }

function tryRows(state: () => FootballState | null, deps: BallDeps, post: Post): Try {
	const kind = segmented(TRIES, (v) => post({ type: 'tryKind', points: Number(v) as 1 | 2 }));
	const [one, two] = Array.from(kind.root.querySelectorAll('button'));
	const result = (good: boolean) => (): void => {
		const s = state();
		if (s) post({ type: 'tryResult', good, player: deps.players[s.ball.off]() });
	};
	const [good, no] = [button('Good', result(true), 'go'), button('No good', result(false))];
	kind.root.setAttribute('aria-label', 'Try');
	return {
		rows: [row(kind.root, good, no)],
		update(s) {
			const t = tryFacts(s);
			kind.set(t.which === null ? null : String(t.which));
			one.disabled = !t.one;
			two.disabled = !t.two;
			good.disabled = no.disabled = !t.on;
		},
	};
}

interface Moves { rows: HTMLElement[]; update(s: FootballState): void }

// turnovers and series starts: each is enabled only where the hub would act on it
function moveRows(post: Post): Moves {
	const turnover = ([['interception', 'Interception'], ['fumble', 'Fumble lost']] as const).map(([kind, text]) => button(text, () => post({ type: 'turnover', kind })));
	const kickoff = button('Kickoff', () => post({ type: 'kickoff' }));
	const ot = button('Start OT series', () => post({ type: 'otSeries' }));
	const comeback = button('Comeback', () => post({ type: 'comeback' }));
	return {
		rows: [row(label('Turnover'), ...turnover), row(kickoff, ot, comeback)],
		update(s) {
			const series = seriesButtons(s);
			turnover.forEach((b) => { b.disabled = !playFacts(s).open; });
			kickoff.disabled = !series.kickoff;
			ot.disabled = !series.otSeries;
			comeback.disabled = !series.comeback;
		},
	};
}

const namesOf = (s: FootballState, key: 'name' | 'short'): Record<Team, string> => ({ home: s.teams.home[key], away: s.teams.away[key] });

interface Setup { rows: HTMLElement[]; update(s: FootballState): void }

// who has the ball, the down and the distance
function setupRows(cur: () => FootballState | null, post: Post): Setup {
	const offense = teamSeg((team) => post({ type: 'possession', team }));
	const down = segmented(DOWNS, (v) => post({ type: 'down', down: Number(v) as 1 | 2 | 3 | 4 }));
	const toGo = relabeled(field('', (t) => checkInt(t, 1, Math.min(MAX_YARDS, FIELDS[cur()?.rules.mode ?? 'football'].len)), (yards) => post({ type: 'toGo', yards })), 'Set');
	const [offLbl, downLbl, goLbl] = [label('Offense'), label('Down'), label('To go')];
	nameBy(offense.root, offLbl);
	nameBy(down.root, downLbl);
	nameBy(toGo.input, goLbl);
	return {
		rows: [row(offLbl, offense.root), row(downLbl, down.root), row(goLbl, toGo.root)],
		update(s) {
			offense.names(s);
			offense.set(s.ball.off);
			const downs = s.ball.phase === 'downs';
			const goal = downs && s.ball.ltg >= FIELDS[s.rules.mode].len;
			down.set(downs ? String(s.ball.down) : null);
			toGo.setValue(goal || !downs ? '' : String(Math.ceil(s.ball.ltg - s.ball.p)));
			toGo.input.placeholder = goal ? 'Goal' : '';
		},
	};
}

export function ballPanel(deps: BallDeps, post: Post): Panel<FootballState> {
	let state: FootballState | null = null;
	const cur = (): FootballState | null => state;
	const situation = h('p', 'situation');
	situation.setAttribute('role', 'status');
	const [setup, spot, play, tries, moves] = [setupRows(cur, post), spotRow(cur, post), playRows(post), tryRows(cur, deps, post), moveRows(post)];
	const bar = button('Down bar', () => post({ type: 'downBar', on: null }));
	const hint = h('p', 'hint');
	const root = card('Ball and downs', situation, ...setup.rows, ...spot.rows, ...play.rows, ...moves.rows, ...tries.rows, row(bar), hint);
	return {
		root,
		update(s) {
			state = s;
			situation.textContent = situationLine(s, namesOf(s, 'name'), namesOf(s, 'short'));
			setup.update(s);
			spot.show(s);
			const { downs } = playFacts(s);
			play.next.disabled = !downs;
			play.gain.enable(downs);
			moves.update(s);
			tries.update(s);
			bar.textContent = `Down bar: ${s.downBar ? 'Shown' : 'Hidden'}`;
			hint.textContent = HINT[s.rules.mode];
		},
	};
}
