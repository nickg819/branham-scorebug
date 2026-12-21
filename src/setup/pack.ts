import { strToU8, zipSync, type Zippable } from 'fflate';
import { PACK_FOLDER } from '../shared/gamepack';
import type { GamePack, PackTeamInfo, Team } from '../shared/types';

export interface PackLogos {
	home: Uint8Array | null;
	away: Uint8Array | null;
	sponsors?: (Uint8Array | null)[]; // in the order of pack.show.sponsors
}

const LOGO_PATH = { home: 'logos/home.png', away: 'logos/away.png' } as const;

// 'WILLOW GLEN' -> 'Willow Glen'
export const titleCase = (s: string): string => s.trim().toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

// characters Mac or Windows refuse in a file name, then tidy spaces and leading dots
const cleanFileName = (s: string): string =>
	s.replace(/[/\\:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '');

export function packTitle(teams: Record<Team, PackTeamInfo>, level = ''): string {
	const lvl = level.trim();
	return `${titleCase(teams.home.name)} vs ${titleCase(teams.away.name)}${lvl ? ` ${lvl}` : ''}`;
}

export function packFileName(pack: GamePack, date: string, level = ''): string {
	return `${cleanFileName(`${packTitle(pack.teams, level)} ${date.trim()}`)}.zip`;
}

// one zip holding 'Branham Scorebug Game/' with game.json and the logos that exist
export function buildGamePack(pack: GamePack, logos: PackLogos): Uint8Array {
	const withLogo = (t: Team): PackTeamInfo => ({ ...pack.teams[t], logo: logos[t] ? LOGO_PATH[t] : null });
	const out: GamePack = { ...pack, teams: { home: withLogo('home'), away: withLogo('away') } };
	const files: Zippable = { [`${PACK_FOLDER}/game.json`]: strToU8(`${JSON.stringify(out, null, '\t')}\n`) };
	for (const t of ['home', 'away'] as const) {
		const b = logos[t];
		if (b) files[`${PACK_FOLDER}/${LOGO_PATH[t]}`] = [b, { level: 0 }]; // PNG is already compressed
	}
	(pack.show?.sponsors ?? []).forEach((sp, i) => {
		const b = logos.sponsors?.[i];
		if (sp.logo && b) files[`${PACK_FOLDER}/${sp.logo}`] = [b, { level: 0 }];
	});
	return zipSync(files);
}
