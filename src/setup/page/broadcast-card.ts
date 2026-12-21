import { ANNOUNCER_MAX, SPONSOR_MAX, SPONSORS_MAX } from '../../shared/show';
import { h } from '../../web/control/dom';
import { messageProblem, type BroadcastDraft, type SponsorDraft } from '../broadcast';
import { blobOf, sponsorPng } from './image';
import { logoJobs } from './pending';
import { btn, field, note, noteList, section, setNotes, textInput } from './ui';

// Optional graphics the Stream Deck's Broadcast keys put over the game: announcer, start countdown, messages, sponsors.
const INTRO = 'Optional. These fill the full-screen cards and lower thirds that the Broadcast keys show. '
	+ 'Everything here but the start time is remembered in this browser for the next game.';

function optionalText(max: number, placeholder: string, value: string, onInput: (v: string) => void): HTMLInputElement {
	const el = textInput(max, placeholder, onInput);
	Object.assign(el, { required: false, value });
	return el;
}

function messagesBox(b: BroadcastDraft, onChange: () => void): HTMLElement {
	const area = Object.assign(h('textarea', 's-area'), { rows: 4, value: b.messages, spellcheck: true });
	const problems = noteList();
	const check = (): void => {
		const problem = messageProblem(area.value);
		area.setCustomValidity(problem); // the download button reports it
		setNotes(problems, problem ? [note(problem, 'error')] : []);
	};
	area.addEventListener('input', () => { b.messages = area.value; check(); onChange(); });
	check();
	return h('div', 's-field', field('Messages', area, 'One per line, up to 12. Each press of the Message key shows the next one.'), problems);
}

function preview(bytes: Uint8Array | null): HTMLElement {
	if (!bytes) return h('span', 's-sp-none', 'No logo');
	const img = Object.assign(h('img', 's-sp-logo'), { alt: '', src: URL.createObjectURL(blobOf(bytes, 'image/png')) });
	img.addEventListener('load', () => URL.revokeObjectURL(img.src), { once: true });
	return img;
}

// one sponsor: name, logo file and remove; pick is async, so the download waits on logoJobs
function sponsorRow(s: SponsorDraft, onChange: () => void, onRemove: () => void): HTMLElement {
	const name = optionalText(SPONSOR_MAX, 'Sponsor name', s.name, (v) => { s.name = v; onChange(); });
	const shown = h('div', 's-sp-pic', preview(s.logo));
	const file = Object.assign(h('input', ''), { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml', hidden: true });
	const status = noteList();
	file.addEventListener('change', () => {
		const f = file.files?.[0];
		if (!f) return;
		void logoJobs.track(sponsorPng(f).then((bytes) => {
			s.logo = bytes;
			shown.replaceChildren(preview(bytes));
			pick.textContent = 'Change logo';
			setNotes(status, []);
			onChange();
			return true;
		}, () => {
			setNotes(status, [note('That file could not be read as a picture. Try a PNG or JPG.', 'error')]);
			return false;
		}));
		file.value = '';
	});
	const pick = btn(s.logo ? 'Change logo' : 'Add logo', () => file.click());
	const clear = btn('Remove', onRemove);
	return h('div', 's-sponsor', shown, h('div', 's-sp-main', field('Sponsor', name), h('div', 's-row', pick, clear, file), status));
}

function sponsorList(b: BroadcastDraft, onChange: () => void): HTMLElement {
	const rows = h('div', 's-sponsors');
	const add = btn('Add a sponsor', () => { b.sponsors.push({ name: '', logo: null }); draw(); });
	const draw = (): void => {
		rows.replaceChildren(...b.sponsors.map((s, i) => sponsorRow(s, onChange, () => { b.sponsors.splice(i, 1); draw(); onChange(); })));
		add.disabled = b.sponsors.length >= SPONSORS_MAX;
	};
	draw();
	return h('div', 's-field', h('span', 's-label', 'Sponsors'), h('span', 's-hint', `Up to ${SPONSORS_MAX}. Each press of the Sponsor key shows the next one.`), rows, h('div', 's-row', add));
}

export function broadcastCard(b: BroadcastDraft, onChange: () => void): HTMLElement {
	const announcer = optionalText(ANNOUNCER_MAX, 'Pat Lee', b.announcer, (v) => { b.announcer = v; onChange(); });
	const start = Object.assign(h('input', 's-text'), { type: 'time', value: b.start });
	start.addEventListener('input', () => { b.start = start.value; onChange(); });
	return section('Broadcast', h('p', 's-hint', INTRO),
		h('div', 's-rules s-top', field('Announcer', announcer), field('Coverage starts', start, 'The Starting soon card counts down to this time.')),
		messagesBox(b, onChange), sponsorList(b, onChange));
}
