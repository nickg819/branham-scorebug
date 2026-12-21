import type { CoreState, Team } from '../../../shared/types';
import { segmented } from '../dom';

const TEAMS: [Team, string][] = [['away', 'Away'], ['home', 'Home']];

// a two-team switch whose buttons carry the short names; call names(s) when the teams change
export function teamSeg(onPick: (t: Team) => void): { root: HTMLElement; set(t: Team | null): void; names(s: CoreState): void } {
	const seg = segmented<Team>(TEAMS, onPick);
	const buttons = Array.from(seg.root.querySelectorAll('button'));
	return {
		root: seg.root,
		set: seg.set,
		names(s) {
			buttons.forEach((b) => { b.textContent = s.teams[b.dataset.value as Team].short; });
		},
	};
}

// a select of the two teams by short name, away first
export function teamSelect(): { root: HTMLSelectElement; names(s: CoreState): void } {
	const root = document.createElement('select');
	root.append(...TEAMS.map(([t, text]) => new Option(text, t)));
	return { root, names: (s) => TEAMS.forEach(([t], i) => { root.options[i].text = s.teams[t].short; }) };
}
