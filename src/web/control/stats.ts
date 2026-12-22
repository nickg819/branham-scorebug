import { readTable } from '../../shared/stat-table';
import { statPlayers, topicsOf, topicsWithStats, type StatForm, type StatPlayer } from '../../shared/stats';
import type { GameState, Sport } from '../../shared/types';
import { button, card, h, label, nameBy, row, type Panel, type Post } from './dom';

const FORMS: [StatForm, string][] = [['panel', 'Half panel'], ['line', 'Stat line']];

const named = (p: StatPlayer): string => (p.num ? `#${p.num} ${p.name}` : p.name);
const day = (ms: number): string => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const pressed = (b: HTMLButtonElement, on: boolean): void => b.setAttribute('aria-pressed', String(on));

// Update stats opens a box for a table copied from a spreadsheet or stat sheet
function updatePart(post: Post, sport: Sport) {
	const box = Object.assign(h('textarea', 'stat-in'), { rows: 6, placeholder: 'Paste a table here, with its heading row' });
	box.setAttribute('aria-label', 'Stats table');
	const result = h('span', 'hint');
	result.setAttribute('role', 'status');
	const save = button('Save stats', () => {
		const t = readTable(box.value, sport);
		result.textContent = t.error || `Saved ${t.rows.length} players.`;
		result.classList.toggle('alert', t.error !== '');
		if (t.error) return;
		post({ type: 'saveStats', sport, rows: t.rows });
		box.value = '';
	}, 'go');
	const clear = button('Clear stats...', () => {
		if (window.confirm('Clear every saved stat for this sport?')) post({ type: 'clearStats' });
	}, 'sub');
	const part = h('div', 'stat-update', box, row(save, clear, result));
	part.hidden = true;
	const open = button('Update stats', () => {
		part.hidden = !part.hidden;
		open.setAttribute('aria-expanded', String(!part.hidden));
	});
	open.setAttribute('aria-expanded', 'false');
	const updated = h('span', 'hint');
	return {
		root: h('div', 'stat-source', row(label('Stats'), open, updated), part),
		show(ms: number | undefined): void {
			updated.textContent = ms === undefined ? 'None saved yet' : `Updated ${day(ms)}`;
			clear.disabled = ms === undefined;
		},
	};
}

// pick a player and a topic, then put the half panel or the stat line up; a player with no stats says so
export function statsPanel(post: Post, sport: Sport): Panel<GameState> {
	const pickLabel = label('Player');
	const pick = h('select', 'player-in');
	nameBy(pick, pickLabel);
	const warning = h('p', 'hint alert');
	warning.setAttribute('role', 'status');
	let topic = topicsOf(sport)[0].id;
	let last: GameState | null = null;
	let listed = '';
	const topics = topicsOf(sport).map((t) => ({ id: t.id, b: button(t.button, () => { topic = t.id; draw(); }, 'topic') }));
	const forms = FORMS.map(([form, text]) => ({ form, b: button(text, () => post({ type: 'showStat', form, player: pick.value, topic }), 'air') }));
	const source = updatePart(post, sport);

	function list(players: StatPlayer[], has: (p: StatPlayer) => boolean): void {
		const options = players.map((p) => [p.id, has(p) ? named(p) : `${named(p)} (no stats)`]);
		const key = JSON.stringify(options);
		if (key === listed) return;
		const was = pick.value;
		listed = key;
		pick.replaceChildren(new Option('Select a player', ''), ...options.map(([id, text]) => new Option(text, id)));
		pick.value = players.some((p) => p.id === was) ? was : '';
	}

	function draw(): void {
		if (!last) return;
		const { show } = last;
		const players = statPlayers(show, sport);
		list(players, (p) => topicsWithStats(show, sport, p.id).length > 0);
		const chosen = players.find((p) => p.id === pick.value);
		const ready = chosen ? topicsWithStats(show, sport, chosen.id) : [];
		if (ready.length && !ready.includes(topic)) topic = ready[0];
		warning.textContent = chosen && !ready.length ? `No stats for ${chosen.name}. Nothing can be shown.` : '';
		warning.hidden = !warning.textContent;
		topics.forEach((t) => { t.b.disabled = !ready.includes(t.id); pressed(t.b, ready.includes(t.id) && t.id === topic); });
		const up = show.stat;
		forms.forEach((f) => {
			f.b.disabled = !ready.length;
			pressed(f.b, up?.form === f.form && up.player === pick.value && up.topic === topic);
		});
		source.show(show.stats[sport]?.updated);
	}

	pick.addEventListener('change', draw);
	const root = card('Player stats', row(pickLabel, pick), warning, row(label('Topic'), h('span', 'topics', ...topics.map((t) => t.b))), row(label('Show'), ...forms.map((f) => f.b)), source.root);
	root.classList.add('player-stats');
	return { root, update(s) { last = s; draw(); } };
}
