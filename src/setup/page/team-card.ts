import { h } from '../../web/control/dom';
import { NAME_MAX, SHORT_MAX } from '../../shared/limits';
import type { Team, TeamInfo } from '../../shared/types';
import type { RGBAImage } from '../logo';
import { opponentChoices, presetLogoPath, presetTeam, PRESETS, type Choice, type Preset } from '../opponents';
import { rememberedTeams } from '../remembered';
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

function option(value: string, text: string): HTMLOptionElement {
	return Object.assign(h('option', '', text), { value });
}

function group(label: string, rows: Choice[], prefix: string): HTMLOptGroupElement {
	const g = h('optgroup', '');
	g.label = label;
	g.append(...rows.map((c, i) => option(`${prefix}${i}`, c.label)));
	return g;
}

async function fetchLogo(p: Preset): Promise<File> {
	const res = await fetch(presetLogoPath(p));
	if (!res.ok) throw new Error(`${res.status}`);
	return new File([await res.blob()], `${p.id}.png`, { type: 'image/png' });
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
	private readonly picker = select([], (v) => this.pick(v));
	private choices: Record<string, Choice[]> = {};
	private logoRun = 0;

	constructor(team: Team, private readonly d: TeamDraft, rival: Rival | null, private readonly onChange: () => void) {
		this.shortByHand = d.info.short !== '';
		this.name.value = d.info.name;
		this.short.value = d.info.short;
		this.logo = logoPanel((r, pixels) => this.gotLogo(r, pixels));
		this.colors = colorsPanel(d, rival, onChange);
		this.colors.setHandSet(team === 'home'); // Branham's colors are set; a new Branham logo does not change them
		const [title, where] = HEAD[team];
		this.root = section(title, h('p', 's-hint', where));
		if (team === 'away') this.root.append(field('Opponent', this.picker, "This season's home opponents and teams you have set up before. You can change anything after."));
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
		const { presets, saved } = opponentChoices(PRESETS, rememberedTeams());
		this.choices = { p: presets, s: saved };
		const groups = [group('Home opponents this season', presets, 'p')];
		if (saved.length) groups.push(group('Your saved teams', saved, 's'));
		this.picker.replaceChildren(option('', 'Choose an opponent...'), ...groups);
	}

	private pick(v: string): void {
		const c = this.choices[v.charAt(0)]?.[Number(v.slice(1))];
		this.picker.value = '';
		if (!c) return;
		if (c.kind === 'saved') this.fill(c.saved.team, () => this.setLogo(rememberedLogo(c.saved.logoDataUrl)));
		else this.fill(presetTeam(c.preset), () => void this.presetLogo(c.preset));
	}

	private fill(t: TeamInfo, loadLogo: () => void): void {
		this.logoRun++;
		Object.assign(this.d.info, t, { logo: null });
		this.name.value = t.name;
		this.short.value = t.short;
		this.shortByHand = true;
		this.colors.setHandSet(true);
		this.colors.sync();
		loadLogo();
		this.onChange();
	}

	// a missing logo falls back to the monogram; the team's names and colors stay
	private async presetLogo(p: Preset): Promise<void> {
		const run = this.logoRun;
		try {
			const f = await fetchLogo(p);
			if (run === this.logoRun) await this.logo.load(f);
		} catch (err) {
			if (run !== this.logoRun) return;
			console.warn('setup: preset logo not loaded', err);
			this.setLogo(null);
			this.logo.showError(`The ${p.school} logo could not be loaded. The bug shows a circle with the short name; you can choose a logo file instead.`);
		}
	}
}

export function teamCard(team: Team, d: TeamDraft, rival: Rival | null, onChange: () => void): TeamCard {
	return new Card(team, d, rival, onChange);
}
