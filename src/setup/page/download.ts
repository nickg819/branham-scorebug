import { parseGamePack } from '../../shared/gamepack';
import type { GamePack } from '../../shared/types';
import { h } from '../../web/control/dom';
import { rememberBroadcast, sponsorLogos } from '../broadcast';
import { buildGamePack, packFileName } from '../pack';
import { rememberTeam } from '../remembered';
import { blobOf, bytesToDataUrl } from './image';
import { toPack, type SetupModel } from './model';
import { logoJobs } from './pending';
import { btn, note, noteList } from './ui';

const HOW = 'Unzip it, then drag the Branham Scorebug Game folder into Documents and choose Replace.';
const CONTROL_URL = 'http://127.0.0.1:41530/control';
const REVOKE_MS = 10000;

export interface DownloadCard {
	root: HTMLElement;
	update(m: SetupModel): void;
}

// the winter look is a switch in the control panel, not part of the game pack
function winterStep(): HTMLElement {
	const panel = Object.assign(h('a', '', 'control panel'), { href: CONTROL_URL, target: '_blank', rel: 'noopener' });
	return h('p', 's-how', h('strong', '', 'Optional, winter theme:'), ' for falling snow and frosted logos, open the ', panel,
		' after you load the game and set ', h('strong', '', 'Theme'), ' to ', h('strong', '', 'Winter'), ' on the top card.');
}

function save(bytes: Uint8Array, name: string): void {
	const url = URL.createObjectURL(blobOf(bytes, 'application/zip'));
	const a = Object.assign(document.createElement('a'), { href: url, download: name });
	document.body.append(a);
	a.click();
	a.remove();
	window.setTimeout(() => URL.revokeObjectURL(url), REVOKE_MS); // Safari needs the URL a moment after click
}

// the opponent goes on the "Previous opponents" list; false when the browser would not store it
function remember(m: SetupModel, pack: GamePack): boolean {
	const logo = m.teams.away.logo;
	const mark = logo?.mark && bytesToDataUrl(logo.mark);
	return rememberTeam({ ...pack.teams.away, logo: null }, logo ? bytesToDataUrl(logo.bytes) : null, undefined, mark);
}

class Card implements DownloadCard {
	readonly root: HTMLElement;
	private model: SetupModel | null = null;
	private readonly fileName = h('p', 's-filename');
	private readonly status = noteList();
	private readonly go = btn('Download game pack', () => void this.download(), 's-primary s-big');

	constructor(private readonly form: HTMLFormElement, private readonly onSaved: () => void) {
		this.root = h('section', 's-card s-download', h('h2', '', 'Download'), this.fileName, this.go, h('p', 's-how', HOW), winterStep(), this.status);
	}

	update(m: SetupModel): void {
		this.model = m;
		this.fileName.textContent = packFileName(toPack(m), m.game.date, m.game.level);
	}

	private async download(): Promise<void> {
		if (!this.model) return;
		if (!this.form.reportValidity()) return this.say(note('Fill in the highlighted field first.', 'error'));
		if (logoJobs.busy && !(await this.logosReady())) return;
		this.make(this.model);
	}

	private async logosReady(): Promise<boolean> {
		this.go.disabled = true;
		this.say(note('Waiting for the logos to finish loading...'));
		const ok = await logoJobs.settled();
		this.go.disabled = false;
		if (!ok) this.say(note('A logo did not load, so no game pack was made. Check both logos, then download again.', 'error'));
		return ok;
	}

	private make(m: SetupModel): void {
		try {
			const pack = toPack(m);
			const check = parseGamePack(pack);
			if (!check.ok) return this.say(note(`Please fix: ${check.errors.join('; ')}.`, 'error'));
			const name = packFileName(pack, m.game.date, m.game.level);
			save(buildGamePack(pack, { home: m.teams.home.logo?.bytes ?? null, away: m.teams.away.logo?.bytes ?? null, sponsors: sponsorLogos(m.broadcast) }), name);
			const kept = [remember(m, pack), rememberBroadcast(m.broadcast)].every(Boolean);
			this.say(note(`Downloaded ${name}.`), ...(kept ? [] : [note('This browser could not remember this opponent or the broadcast details for next time. The game pack is not affected.')]));
			this.onSaved();
		} catch {
			this.say(note('The game pack could not be made. Reload the page and try again.', 'error'));
		}
	}

	private say(...notes: HTMLElement[]): void {
		this.status.replaceChildren(...notes);
	}
}

export function downloadCard(form: HTMLFormElement, onSaved: () => void): DownloadCard {
	return new Card(form, onSaved);
}
