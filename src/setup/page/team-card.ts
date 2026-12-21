import { h } from '../../web/control/dom';
import { MASCOT_MAX, NAME_MAX, SHORT_MAX } from '../../shared/limits';
import type { Team, TeamInfo } from '../../shared/types';
import type { RGBAImage } from '../logo';
import { opponentChoices, presetLogoPath, presetTeam, PRESETS, type Choice, type Preset } from '../opponents';
import { rememberedTeams, type Remembered } from '../remembered';
import { colorsPanel, type ColorsPanel, type Rival } from './colors-panel';
import { blobOf, dataUrlToBytes, pngResult } from './image';
import { logoPanel, type LogoPanel } from './logo-panel';
import type { LogoResult, TeamDraft } from './model';
import { fetchImage, logoJobs } from './pending';
import { field, section, select, textInput } from './ui';

export interface TeamCard {
	root: HTMLElement;
	setLogo(r: LogoResult | null): void;
	refresh(): void;
	reloadRemembered(): void;
}

const HEAD: Record<Team, [string, string]> = {
	home: ['Branham (home)', 'On the right in the large design, on the bottom row in the small one.'],
	away: ['Opponent (away)', 'On the left in the large design, on the top row in the small one.'],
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

const pngFile = (data: Blob, name: string): File => new File([data], `${name}.png`, { type: 'image/png' });

async function fetchLogo(p: Preset): Promise<File> {
	const res = await fetchImage(presetLogoPath(p));
	return pngFile(await res.blob(), p.id);
}

// a damaged stored logo falls back to no logo
function rememberedPng(dataUrl: string | null | undefined): Uint8Array | null {
	if (!dataUrl) return null;
	try {
		return dataUrlToBytes(dataUrl);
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
	private readonly mascot = textInput(MASCOT_MAX, 'e.g. RAMS', (v) => this.setMascot(v));
	private readonly logo: LogoPanel;
	private readonly colors: ColorsPanel;
	private readonly picker = select([], (v) => this.pick(v));
	private choices: Record<string, Choice[]> = {};

	constructor(team: Team, private readonly d: TeamDraft, rival: Rival | null, private readonly onChange: () => void) {
		this.shortByHand = d.info.short !== '';
		this.name.value = d.info.name;
		this.short.value = d.info.short;
		this.logo = logoPanel(d.info, { onMark: (pixels) => this.gotMark(pixels), onLogo: (r) => this.gotLogo(r) });
		this.colors = colorsPanel(d, rival, () => this.recolored());
		this.colors.setHandSet(team === 'home'); // Branham's colors are set; a new Branham logo does not change them
		const [title, where] = HEAD[team];
		this.root = section(title, h('p', 's-hint', where));
		if (team === 'away') this.root.append(field('Opponent', this.picker, "Home opponents and teams you have set up before. You can change anything after."));
		const names = h('div', 's-row s-names', field('Full name', this.name, 'Shown in the large design and in messages.'),
			field('Short name', this.short, 'Up to 6 letters. Shown in the small design and on the Stream Deck keys.'));
		if (team === 'away') names.append(field('Mascot (optional)', this.mascot, 'Shown in the +3 or GOAL message when the full name is too long.'));
		this.root.append(names, h('h3', '', 'Logo'), this.logo.root, h('h3', '', 'Colors'), this.colors.root);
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

	private setMascot(v: string): void {
		this.d.info.mascot = v;
		this.onChange();
	}

	// before the circle is painted, so it can use the colors the logo suggests
	private gotMark(pixels: RGBAImage | null): void {
		if (pixels) this.colors.suggest(pixels);
		else this.colors.clearSuggestion();
	}

	private gotLogo(r: LogoResult | null): void {
		this.d.logo = r;
		this.onChange();
	}

	private recolored(): void {
		this.logo.recolor();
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
		const groups = [group('Home opponents', presets, 'p')];
		if (saved.length) groups.push(group('Your saved teams', saved, 's'));
		this.picker.replaceChildren(option('', 'Choose an opponent...'), ...groups);
	}

	private pick(v: string): void {
		const c = this.choices[v.charAt(0)]?.[Number(v.slice(1))];
		this.picker.value = '';
		if (!c) return;
		if (c.kind === 'saved') this.fill(c.saved.team, () => this.savedLogo(c.saved));
		else this.fill(presetTeam(c.preset), () => void logoJobs.track(this.presetLogo(c.preset)));
	}

	private fill(t: TeamInfo, loadLogo: () => void): void {
		const mascot = t.mascot ?? '';
		Object.assign(this.d.info, t, { mascot, logo: null });
		this.name.value = t.name;
		this.short.value = t.short;
		this.mascot.value = mascot;
		this.shortByHand = true;
		this.colors.setHandSet(true);
		this.colors.sync();
		this.setLogo(null); // never the last school's logo beside the new name
		loadLogo();
		this.onChange();
	}

	// a logo saved without its circle is painted again, so the circle still follows the colors
	private savedLogo(s: Remembered): void {
		const mark = rememberedPng(s.markDataUrl);
		if (mark) void this.logo.load(pngFile(blobOf(mark, 'image/png'), 'logo'));
		else {
			const png = rememberedPng(s.logoDataUrl);
			this.setLogo(png && pngResult(png));
		}
	}

	// a missing logo falls back to the monogram; the team's names and colors stay
	private async presetLogo(p: Preset): Promise<boolean> {
		const stamp = this.logo.stamp(); // a logo chosen meanwhile wins
		this.logo.show('Loading the logo...', 'info');
		try {
			const f = await fetchLogo(p);
			return stamp !== this.logo.stamp() || await this.logo.load(f);
		} catch (err) {
			if (stamp !== this.logo.stamp()) return true;
			console.warn('setup: preset logo not loaded', err);
			this.setLogo(null);
			this.logo.show(`The ${p.school} logo could not be loaded. The bug shows a circle with the short name; you can choose a logo file instead.`, 'error');
			return false;
		}
	}
}

export function teamCard(team: Team, d: TeamDraft, rival: Rival | null, onChange: () => void): TeamCard {
	return new Card(team, d, rival, onChange);
}
