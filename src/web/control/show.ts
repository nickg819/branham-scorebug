import { ANNOUNCER_MAX, itemCount, slateTitle, type LowerKind, type SlateKind } from '../../shared/show';
import type { GameState } from '../../shared/types';
import { button, card, h, label, row, type Panel, type Post } from './dom';
import { messagesPart } from './messages';

// the Broadcast keys in the dock: full-screen cards, lower thirds and Clear, in every sport
const CARDS: [SlateKind, string][] = [['starting', 'Starting soon'], ['halftime', 'Halftime'], ['final', 'Final'], ['technical', 'Technical'], ['weather', 'Weather']];
const LOWER_BUTTONS: [LowerKind, string][] = [['announcer', 'Announcer'], ['message', 'Next message'], ['sponsor', 'Next sponsor']];

// 'BETWEEN SETS' -> 'Between sets'
const sentence = (t: string): string => t.charAt(0) + t.slice(1).toLowerCase();

const pressed = (b: HTMLButtonElement, on: boolean): void => b.setAttribute('aria-pressed', String(on));

function onAir(s: GameState): string {
	const up = [s.show.slate && slateTitle(s.show.slate, s.sport), s.show.lower && `${s.show.lower.kind} lower third`, s.show.stat && 'player stats'].filter(Boolean);
	return up.length ? `On air: ${up.join(', ').toLowerCase()}` : 'Nothing on air';
}

// the announcer's name, changeable during the game; the box keeps what is being typed
function announcerPart(post: Post) {
	const name = Object.assign(h('input', 'note-in'), { type: 'text', maxLength: ANNOUNCER_MAX, placeholder: 'e.g. Pat Lee' });
	name.setAttribute('aria-label', 'Announcer name');
	let saved = '';
	const save = button('Save', () => post({ type: 'setAnnouncer', name: name.value }));
	const sync = (): void => { save.disabled = name.value.trim() === saved; };
	name.addEventListener('input', sync);
	name.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !save.disabled) save.click(); });
	return {
		root: row(label('Announcer'), name, save),
		update(announcer: string): void {
			if (announcer !== saved && document.activeElement !== name) name.value = announcer;
			saved = announcer;
			sync();
		},
	};
}

export function showPanel(post: Post): Panel<GameState> {
	const cards = CARDS.map(([kind, text]) => ({ kind, b: button(text, () => post({ type: 'slate', kind })) }));
	const lowers = LOWER_BUTTONS.map(([kind, text]) => ({ kind, b: button(text, () => post({ type: 'lower', kind })) }));
	const skip = button('Skip message', () => post({ type: 'skipMessage' }));
	const clear = button('Clear graphics', () => post({ type: 'clearShow' }), 'go stop');
	const status = h('span', 'hint');
	const msgs = messagesPart(post);
	const who = announcerPart(post);
	const root = card('Broadcast', row(label('Cards'), ...cards.map((c) => c.b)), who.root, row(label('Lower thirds'), ...lowers.map((l) => l.b), skip), msgs.root, row(clear, status));
	root.classList.add('broadcast');
	return {
		root,
		update(s) {
			cards.forEach((c) => {
				pressed(c.b, s.show.slate === c.kind);
				if (c.kind === 'halftime') c.b.textContent = sentence(slateTitle('halftime', s.sport));
			});
			lowers.forEach((l) => {
				pressed(l.b, s.show.lower?.kind === l.kind);
				l.b.disabled = itemCount(s.show.content, l.kind) === 0;
			});
			skip.disabled = s.show.content.messages.length < 2;
			status.textContent = onAir(s);
			msgs.update(s.show);
			who.update(s.show.content.announcer);
		},
	};
}
