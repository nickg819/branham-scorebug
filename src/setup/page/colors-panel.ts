import { h } from '../../web/control/dom';
import { clashes, darkShade, ensureWhiteText, suggestColors, type ColorSuggestion } from '../colors';
import type { RGBAImage } from '../logo';
import type { TeamDraft } from './model';
import { btn, field, note, noteList, setNotes } from './ui';

export interface Rival {
	color: () => string;
	name: string;
}

export interface ColorsPanel {
	root: HTMLElement;
	suggest(pixels: RGBAImage): void;
	clearSuggestion(): void; // the logo is gone or came with no pixels
	setHandSet(v: boolean): void;
	sync(): void; // pickers and notes from the draft
	refresh(): void; // notes only (the rival's color changed)
}

function picker(onInput: (v: string) => void, onChange: (v: string) => void): HTMLInputElement {
	const el = h('input', 's-color');
	el.type = 'color';
	el.addEventListener('input', () => onInput(el.value));
	el.addEventListener('change', () => onChange(el.value));
	return el;
}

function swatch(color: string, onPick: (c: string) => void): HTMLButtonElement {
	const b = btn('', () => onPick(color), 's-swatch');
	b.style.background = color;
	b.title = `Use ${color} as the main color`;
	b.setAttribute('aria-label', `Use ${color} as the main color`);
	return b;
}

class Colors implements ColorsPanel {
	readonly root: HTMLElement;
	private handSet = false; // colors changed by hand: a new logo no longer overwrites them
	private darkened = false;
	private sugg: ColorSuggestion | null = null;
	private readonly main = picker((v) => this.setMain(v), (v) => this.setMain(v, true));
	private readonly dark = picker((v) => this.setOne('dark', v), (v) => this.setOne('dark', v));
	private readonly accent = picker((v) => this.setOne('accent', v), (v) => this.setOne('accent', v));
	private readonly swatches = h('div', 's-swatches');
	private readonly fromLogo: HTMLElement;
	private readonly notes = noteList();

	constructor(private readonly d: TeamDraft, private readonly rival: Rival | null, private readonly onChange: () => void) {
		const pickers = h('div', 's-row', field('Main', this.main), field('Dark', this.dark), field('Accent', this.accent));
		const reuse = btn('Use logo colors', () => this.applySuggestion());
		this.fromLogo = h('div', 's-row', h('span', 's-label', 'From the logo'), this.swatches, reuse);
		this.root = h('div', 's-colors', pickers, this.fromLogo, this.notes);
		this.sync();
	}

	setHandSet(v: boolean): void {
		this.handSet = v;
	}

	suggest(pixels: RGBAImage): void {
		this.sugg = suggestColors(pixels);
		if (!this.handSet) this.applySuggestion();
		else this.sync();
	}

	clearSuggestion(): void {
		this.sugg = null;
		this.darkened = false;
		this.sync();
	}

	private applySuggestion(): void {
		if (!this.sugg) return;
		const s = this.sugg;
		this.handSet = false;
		this.darkened = s.swatches.length > 0 && s.color !== s.swatches[0];
		Object.assign(this.d.info, { color: s.color, dark: s.dark, accent: s.accent });
		this.changed();
	}

	// main color: darkened until white text reads, and the dark shade follows it
	private setMain(v: string, final = false): void {
		const fixed = ensureWhiteText(v);
		this.handSet = true;
		this.darkened = fixed !== v.toLowerCase();
		Object.assign(this.d.info, { color: fixed, dark: darkShade(fixed) });
		if (final) this.main.value = fixed;
		this.changed(!final);
	}

	private setOne(key: 'dark' | 'accent', v: string): void {
		this.handSet = true;
		this.d.info[key] = v;
		this.changed(true);
	}

	private changed(keepPickers = false): void {
		if (!keepPickers) this.sync();
		else this.refresh();
		this.onChange();
	}

	sync(): void {
		this.main.value = this.d.info.color;
		this.dark.value = this.d.info.dark;
		this.accent.value = this.d.info.accent;
		this.fromLogo.hidden = !this.sugg;
		this.swatches.replaceChildren(...(this.sugg?.swatches ?? []).map((c) => swatch(c, (v) => this.setMain(v, true))));
		this.refresh();
	}

	refresh(): void {
		const out: HTMLElement[] = [];
		if (this.darkened) out.push(note('The main color was darkened so white scores and names read clearly on it.'));
		if (this.rival && clashes(this.d.info.color, this.rival.color())) out.push(this.clashNote(this.rival));
		setNotes(this.notes, out);
	}

	private clashNote(r: Rival): HTMLElement {
		const others = (this.sugg?.swatches ?? []).filter((c) => !clashes(ensureWhiteText(c), r.color()));
		const text = `This color is too close to ${r.name}, so viewers may not tell the teams apart.` +
			(others.length ? ' Try one of the other logo colors:' : ' Pick a different main color.');
		return note(text, 'warn', ...others.map((c) => swatch(c, (v) => this.setMain(v, true))));
	}
}

export function colorsPanel(d: TeamDraft, rival: Rival | null, onChange: () => void): ColorsPanel {
	return new Colors(d, rival, onChange);
}
