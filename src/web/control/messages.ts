import { MESSAGE_MAX, MESSAGES_MAX, type ShowState } from '../../shared/show';
import { button, h, label, row, type Post } from './dom';

// type a message during the game: Show now puts it on the bug at once, Add to list saves it for the Message key
function messageDraft(post: Post) {
	const text = Object.assign(h('input', 'note-in'), { type: 'text', maxLength: MESSAGE_MAX, placeholder: 'e.g. HAPPY SENIOR NIGHT' });
	text.setAttribute('aria-label', 'New message');
	const send = (show: boolean): void => {
		const t = text.value.trim();
		if (!t) return;
		post({ type: 'addMessage', text: t, show });
		text.value = '';
		text.dispatchEvent(new Event('input'));
	};
	const now = button('Show now', () => send(true), 'go');
	const add = button('Add to list', () => send(false));
	text.addEventListener('keydown', (e) => { if (e.key === 'Enter') now.click(); });
	return { text, now, add };
}

// one row per message: show it again, or take it off the list
function messageRow(post: Post, msg: string, index: number, onAir: boolean): HTMLElement {
	const show = button('Show', () => post({ type: 'addMessage', text: msg, show: true }));
	show.setAttribute('aria-pressed', String(onAir));
	const remove = button('Remove', () => post({ type: 'removeMessage', index }), 'sub');
	show.setAttribute('aria-label', `Show ${msg}`);
	remove.setAttribute('aria-label', `Remove ${msg}`);
	return h('li', 'msg-row', h('span', 'msg-text', msg), show, remove);
}

export function messagesPart(post: Post) {
	const d = messageDraft(post);
	const list = h('ol', 'msg-list');
	const status = h('span', 'hint');
	let drawn = '';
	const full = (s: ShowState): boolean => s.content.messages.length >= MESSAGES_MAX && !s.content.messages.includes(d.text.value.trim());
	let last: ShowState | null = null;
	const sync = (): void => {
		const blank = d.text.value.trim() === '';
		const isFull = last !== null && full(last);
		d.now.disabled = blank || isFull;
		d.add.disabled = blank || isFull;
		status.textContent = isFull ? `The list holds ${MESSAGES_MAX}. Remove one to add another.` : '';
	};
	d.text.addEventListener('input', sync);
	sync();
	return {
		root: h('div', 'msgs', row(label('Messages'), d.text), row(d.now, d.add, status), list),
		update(s: ShowState): void {
			last = s;
			const on = s.lower?.kind === 'message' ? s.lower.index : -1;
			const key = JSON.stringify([s.content.messages, on]);
			if (key !== drawn) list.replaceChildren(...s.content.messages.map((m, i) => messageRow(post, m, i, i === on)));
			drawn = key;
			sync();
		},
	};
}
