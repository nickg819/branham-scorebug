import { NOTE_MAX } from '../../shared/limits';
import type { CoreState, Note, Team } from '../../shared/types';
import { button, card, h, label, nameBy, row, segmented, type Panel, type Post } from './dom';

type NoteTeam = Team | 'none';
const COLORS: [NoteTeam, string][] = [['home', 'Branham'], ['away', 'Opponent'], ['none', 'None']];

// text and color are a draft: nothing reaches the bug until Save note; a blank draft cannot be saved
function noteDraft(post: Post) {
	let team: NoteTeam = 'none';
	const text = Object.assign(h('input', 'note-in'), { type: 'text', maxLength: NOTE_MAX, placeholder: 'e.g. NEXT SCORE WINS' });
	text.setAttribute('aria-label', 'Note text');
	const colors = segmented(COLORS, (v) => { team = v; colors.set(v); });
	const blank = (): boolean => text.value.trim() === '';
	const save = button('Save note', () => { if (!blank()) post({ type: 'note', text: text.value, team }); }, 'go');
	const sync = (): void => { save.disabled = blank(); };
	text.addEventListener('input', sync);
	text.addEventListener('keydown', (e) => { if (e.key === 'Enter') save.click(); });
	sync();
	return {
		text, colors, save,
		seed(n: Note): void {
			text.value = n.text;
			team = n.team;
			colors.set(team);
			sync();
		},
	};
}

export function notePanel(post: Post): Panel<CoreState> {
	const d = noteDraft(post);
	const status = h('span', 'hint');
	let seeded = false;
	const hide = button('Hide note', () => post({ type: 'hideNote' }));
	const colorLbl = label('Color');
	nameBy(d.colors.root, colorLbl);
	const root = card('Note bar', row(d.text), row(colorLbl, d.colors.root), row(d.save, hide, status));
	root.dataset.panel = 'note';
	return {
		root,
		update(s: CoreState) {
			if (!seeded) d.seed(s.note);
			seeded = true;
			status.textContent = s.note.until !== null ? 'showing' : 'hidden';
		},
	};
}
