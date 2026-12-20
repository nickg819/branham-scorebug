import type { GameState, Team } from '../../shared/types';
import { button, card, h, label, row, segmented, type Panel, type Post } from './dom';
import { NOTE_MAX } from './validate';

type NoteTeam = Team | 'none';
const COLORS: [NoteTeam, string][] = [['home', 'Branham'], ['away', 'Opponent'], ['none', 'None']];

// text and color are a draft: nothing reaches the bug until Save note
export function notePanel(post: Post): Panel {
	let draftTeam: NoteTeam = 'none';
	let seeded = false;
	const text = h('input', 'note-in');
	text.type = 'text';
	text.maxLength = NOTE_MAX;
	text.placeholder = 'e.g. NEXT SCORE WINS';
	const colors = segmented(COLORS, (v) => {
		draftTeam = v;
		colors.set(v);
	});
	const status = h('span', 'hint');
	const save = (): void => post({ type: 'note', text: text.value, team: draftTeam });
	text.addEventListener('keydown', (e) => {
		if (e.key === 'Enter') save();
	});
	const root = card(
		'Note bar',
		row(text),
		row(label('Color'), colors.root),
		row(button('Save note', save, 'go'), button('Hide note', () => post({ type: 'hideNote' })), status),
	);
	return {
		root,
		update(s: GameState) {
			if (!seeded) {
				seeded = true;
				text.value = s.note.text;
				draftTeam = s.note.team;
				colors.set(draftTeam);
			}
			status.textContent = s.note.until !== null ? 'showing' : 'hidden';
		},
	};
}
