import type { FootballMode, FootballState, PenaltyResult } from '../../../shared/football/types';
import type { Team } from '../../../shared/types';
import { button, card, h, label, nameBy, row, type Panel, type Post } from '../dom';
import { checkInt } from '../validate';
import { teamSeg } from './teamseg';
import { foulEffect, foulLabel, foulOptions, MAX_YARDS, type FoulOption } from './view';

const RESULTS: [PenaltyResult, string][] = [['enforce', 'Enforce'], ['declined', 'Declined'], ['offsetting', 'Offsetting'], ['pickedUp', 'Picked up']];
const YARD_RESULTS: PenaltyResult[] = ['enforce', 'declined'];

// the Call list: picking a foul fills the name and yards; the list is rebuilt only when the mode changes
function callSelect(onPick: (f: FoulOption) => void): { root: HTMLSelectElement; load(mode: FootballMode): void; picked(): FoulOption } {
	const root = h('select', 'call-in');
	let list: FoulOption[] = [];
	let mode: FootballMode | null = null;
	const picked = (): FoulOption => list[root.selectedIndex] ?? { name: '', yards: 5, effect: 'none' };
	root.addEventListener('change', () => onPick(picked()));
	return {
		root,
		picked,
		load(next) {
			if (next === mode) return;
			mode = next;
			list = foulOptions(next);
			root.replaceChildren(...list.map((f, i) => new Option(foulLabel(f), String(i))));
			onPick(picked());
		},
	};
}

interface Form { rows: HTMLElement[]; update(s: FootballState): void; reset(): void }

// the call, name, yards and side; a result button posts them (yards only matter when a penalty is enforced or declined)
function penaltyForm(post: Post): Form {
	let mode: FootballMode = 'football';
	let team: Team = 'away';
	const name = Object.assign(h('input', 'foul-in'), { type: 'text', maxLength: 30, placeholder: 'FOUL NAME' });
	const yards = Object.assign(h('input', 'num-in'), { type: 'text', inputMode: 'numeric' });
	const err = h('span', 'err');
	err.setAttribute('role', 'alert');
	const call = callSelect((f) => { name.value = f.name; yards.value = String(f.yards); err.textContent = ''; });
	const against = teamSeg((t) => { team = t; against.set(t); });
	against.set(team);
	const send = (result: PenaltyResult) => (): void => {
		const r = checkInt(yards.value, 0, MAX_YARDS);
		const needed = YARD_RESULTS.includes(result);
		err.textContent = r.ok || !needed ? '' : r.error;
		if (r.ok || !needed) post({ type: 'penalty', result, name: name.value, yards: r.ok ? r.value : 0, team, effect: foulEffect(mode, name.value) });
	};
	const labels = [label('Call'), label('Name'), label('Yards'), label('Against')];
	[call.root, name, yards, against.root].forEach((c, i) => nameBy(c, labels[i]));
	const rows = [call.root, name, yards, against.root].map((c, i) => row(labels[i], c));
	return {
		reset() { team = 'away'; against.set(team); },
		rows: [...rows, row(err), h('div', 'pen-btns', ...RESULTS.map(([result, text]) => button(text, send(result))))],
		update(s) {
			mode = s.rules.mode;
			against.names(s);
			call.load(s.rules.mode);
		},
	};
}

export function flagPanel(post: Post): Panel<FootballState> {
	const flag = button('Flag thrown', () => post({ type: 'flag', on: null }));
	const status = h('span', 'state');
	const form = penaltyForm(post);
	return {
		newGame: form.reset,
		root: card('Flag', row(flag, status), ...form.rows),
		update(s) {
			form.update(s);
			flag.classList.toggle('flagged', s.flag);
			flag.textContent = s.flag ? 'Flag is down (clear it)' : 'Flag thrown';
			status.textContent = s.flag ? 'FLAG shows on the bug' : '';
		},
	};
}
