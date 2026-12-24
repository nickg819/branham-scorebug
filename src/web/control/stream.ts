import type { GameState } from '../../shared/types';
import { button, card, h, row, type Panel } from './dom';

// Hudl's own player for one broadcast. The operator pastes either of the two things Hudl hands out for it: the embed
// code (or its link) from vCloud, or the Share link from the school's Hudl Fan page. Both carry the broadcast's number.
const EMBED = 'https://vcloud.hudl.com/broadcast/embed/';
const EMBED_LINK = /vcloud\.hudl\.com\/broadcast\/embed\/(\d+)/i;
const FAN_LINK = /fan\.hudl\.com\/[^\s"'<>]*[?&]b=([^&#\s"'<>]+)/i;
const SAVED = 'scorebug.stream';

// a page in the player may not navigate the control panel away in the middle of a game
const SANDBOX = 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox';
const BAD_LINK = 'That is not a Hudl broadcast link. On the broadcast\'s Hudl page, click Share and copy the link.';
const HELP = 'Muted, and behind the game by a delay. Hudl may play an ad first. Each broadcast has its own link. A paid game asks for a Hudl login.';

function fanBroadcast(code: string): string | null {
	try {
		return /^Broadcast(\d+)$/.exec(atob(decodeURIComponent(code)))?.[1] ?? null;
	} catch {
		return null; // cut short or mistyped
	}
}

// the broadcast's number, or null when the text is not a Hudl broadcast link
export function broadcastId(text: string): string | null {
	const embed = EMBED_LINK.exec(text);
	if (embed) return embed[1];
	const fan = FAN_LINK.exec(text);
	return fan ? fanBroadcast(fan[1]) : null;
}

// the link is kept in this browser only; a browser that blocks storage just asks for it again
function savedId(): string {
	try { return localStorage.getItem(SAVED) ?? ''; } catch { return ''; }
}
function saveId(id: string): void {
	try { localStorage.setItem(SAVED, id); } catch { /* not kept */ }
}

function player(id: string): HTMLIFrameElement {
	const f = h('iframe', 'stream-view');
	f.title = 'Live stream on Hudl';
	f.setAttribute('sandbox', SANDBOX);
	f.setAttribute('allow', 'autoplay; fullscreen; encrypted-media');
	f.src = `${EMBED}${id}?autoplay=1&muted=1`;
	return f;
}

// off until Show stream is clicked, and Hide stream takes the player out, so it costs the game computer nothing
function viewer() {
	const box = h('div', 'stream-box');
	box.hidden = true;
	const open = Object.assign(h('a', 'stream-open', 'Open in its own window'), { target: '_blank', rel: 'noopener' });
	let on = false;
	let id: string | null = null;
	const toggle = button('Show stream', () => show(!on), 'go');

	function show(next: boolean): void {
		on = next && id !== null;
		box.replaceChildren(...(on && id ? [player(id)] : []));
		box.hidden = !on;
		toggle.textContent = on ? 'Hide stream' : 'Show stream';
		toggle.className = on ? 'go stop' : 'go';
	}
	return {
		box, open, toggle,
		start(): void { if (!on) show(true); },
		setId(next: string | null): void {
			toggle.disabled = next === null;
			open.hidden = next === null;
			if (next) open.href = EMBED + next;
			if (next === id) return;
			id = next;
			show(false); // a link typed a digit at a time must not load a player for each one
		},
	};
}

export function streamPanel(): Panel<GameState> {
	const link = Object.assign(h('input', 'note-in'), { type: 'text', placeholder: 'Paste the Hudl link' });
	link.setAttribute('aria-label', 'Hudl broadcast link');
	const hint = h('span', 'hint');
	hint.setAttribute('role', 'status');
	const view = viewer();

	function read(): string | null {
		const id = broadcastId(link.value);
		const bad = id === null && link.value.trim() !== '';
		hint.textContent = bad ? BAD_LINK : HELP;
		hint.classList.toggle('alert', bad);
		view.setId(id);
		return id;
	}
	link.addEventListener('input', () => {
		const id = read();
		if (id || !link.value.trim()) saveId(id ?? '');
	});
	link.addEventListener('keydown', (e) => { if (e.key === 'Enter') view.start(); });

	const kept = savedId();
	link.value = kept && EMBED + kept;
	read();
	const root = card('Stream check', row(link), row(view.toggle, view.open), view.box, hint);
	root.classList.add('stream-check');
	return { root, update: () => undefined };
}
