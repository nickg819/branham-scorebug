import { h } from '../../web/control/dom';
import { NAME_MAX, SHORT_MAX } from '../../shared/limits';
import type { Team } from '../../shared/types';
import type { RGBAImage } from '../logo';
import { rememberedTeams, type Remembered } from '../remembered';
import { colorsPanel, type ColorsPanel, type Rival } from './colors-panel';
import { dataUrlToBytes, pngResult } from './image';
import { logoPanel, type LogoPanel } from './logo-panel';
import type { LogoResult, TeamDraft } from './model';
import { field, section, select, textInput } from './ui';

export interface TeamCard {
	root: HTMLElement;
	setLogo(r: LogoResult | null): void;
	refresh(): void;
	reloadRemembered(): void;
}

const HEAD: Record<Team, [string, string]> = {
	home: ['Branham (home)', 'Right plate in design C, bottom row in design B.'],
	away: ['Opponent (away)', 'Left plate in design C, top row in design B.'],
};

// 'WILLOW GLEN' -> 'WG', 'LYNBROOK' -> 'LYN'
export function shortFromName(name: string): string {
	const words = name.trim().toUpperCase().split(/\s+/).filter(Boolean);
	return words.length > 1 ? words.map((w) => w[0]).join('').slice(0, 6) : (words[0] ?? '').slice(0, 3);
}

// a damaged stored logo falls back to no logo
function rememberedLogo(dataUrl: string | null): LogoResult | null {
	if (!dataUrl) return null;
	try {
		return pngResult(dataUrlToBytes(dataUrl));
	} catch (err) {
		console.warn('setup: remembered logo could not be read', err);
		return null;
	}
}

class Card implements TeamCard {
	readonly root: HTMLElement;
	private shortByHand: boolean;
	private readonly name = textInput(NAME_MAX, 'e.g. WILLOW GLEN', (v) => this.setName(v));
	private readonly short = textInput(SHORT_MAX, 'e.g. WG', (v) => this.setShort(v));
	private readonly logo: LogoPanel;
	private readonly colors: ColorsPanel;
	private readonly previous = select([], (v) => this.pickPrevious(Number(v)));
	private remembered: Remembered[] = [];

	constructor(team: Team, private readonly d: TeamDraft, rival: Rival | null, private readonly onChange: () => void) {
		this.shortByHand = d.info.short !== '';
		this.name.value = d.info.name;
		this.short.value = d.info.short;
		this.logo = logoPanel((r, pixels) => this.gotLogo(r, pixels));
		this.colors = colorsPanel(d, rival, onChange);
		this.colors.setHandSet(team === 'home'); // Branham's colors are set; a new Branham logo does not change them
		const [title, where] = HEAD[team];
		this.root = section(title, h('p', 's-hint', where));
		if (team === 'away') this.root.append(field('Previous opponents', this.previous, 'Teams you have set up before in this browser.'));
		this.root.append(h('div', 's-row s-names', field('Full name', this.name, 'Shown on the scorebug.'),
			field('Short name', this.short, 'Up to 6 letters, for the Stream Deck keys.')),
			h('h3', '', 'Logo'), this.logo.root, h('h3', '', 'Colors'), this.colors.root);
		if (team === 'away') this.reloadRemembered();
	}

	private setName(v: string): void {
		this.d.info.name = v;
		if (!this.shortByHand) {
			this.d.info.short = shortFromName(v);
			this.short.value = this.d.info.short;
		}
		this.onChange();
	}

	private setShort(v: string): void {
		this.shortByHand = v.trim() !== '';
		this.d.info.short = v;
		this.onChange();
	}

	private gotLogo(r: LogoResult | null, pixels: RGBAImage | null): void {
		this.d.logo = r;
		if (pixels) this.colors.suggest(pixels);
		else this.colors.clearSuggestion();
		this.onChange();
	}

	setLogo(r: LogoResult | null): void {
		this.logo.setPrepared(r);
	}

	refresh(): void {
		this.colors.refresh();
	}

	reloadRemembered(): void {
		this.remembered = rememberedTeams();
		const opts: [string, string][] = this.remembered.map((r, i) => [String(i), r.team.name]);
		const first: [string, string] = ['', opts.length ? 'Choose a team...' : 'None yet'];
		this.previous.replaceChildren(...[first, ...opts].map(([value, text]) => Object.assign(h('option', '', text), { value })));
		this.previous.disabled = opts.length === 0;
	}

	private pickPrevious(i: number): void {
		const r = this.remembered[i];
		if (!r) return;
		Object.assign(this.d.info, r.team);
		this.name.value = r.team.name;
		this.short.value = r.team.short;
		this.shortByHand = true;
		this.colors.setHandSet(true);
		this.colors.sync();
		this.setLogo(rememberedLogo(r.logoDataUrl));
		this.previous.value = '';
	}
}

export function teamCard(team: Team, d: TeamDraft, rival: Rival | null, onChange: () => void): TeamCard {
	return new Card(team, d, rival, onChange);
}
