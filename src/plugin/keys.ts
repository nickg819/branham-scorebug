import { parseAction } from '../shared/actions';
import { IDLE_GAME } from '../shared/idle';
import { reduce } from '../shared/reducer';
import { clockRemaining, fmtClock, periodLabel } from '../shared/rules';
import { isTimed, periodOf, pkAllowed } from '../shared/soccer/rules';
import type { Action, BasketballState, GameState, Sport, SportState } from '../shared/types';
import { BASEBALL_KEYS } from './baseball-keys';
import { FOOTBALL_KEYS } from './football-keys';
import {
	adjustLabel, amount, dimmed, forTeam, inertFace, loadFace, NEUTRAL, signed, spec, type KeyKind, type KeySettings, type KeySpec, type SportKeys,
} from './keyspec';
import { SHOW_FACES, showAction } from './show-keys';
import { SOCCER_KEYS } from './soccer-keys';
import { VOLLEYBALL_KEYS } from './volleyball-keys';

export type { KeyKind, KeySettings, KeySpec } from './keyspec';

const GOLD = '#f5c518';
const NOTE_CHARS = 12;

function basketball(kind: KeyKind, set: KeySettings): unknown {
	const delta = amount(set);
	switch (kind) {
		case 'score': return { type: 'score', team: set.team, delta };
		case 'foul': return { type: 'foul', team: set.team, delta };
		case 'timeout': return { type: 'useTimeout', team: set.team, kind: set.kind === undefined ? undefined : String(set.kind) };
		case 'period': return { type: 'period', step: 1 };
		case 'doubleFoul': return { type: 'doubleFoul' };
		default: return null;
	}
}

const BASKETBALL_KEYS: SportKeys<BasketballState> = {
	label: 'BASKETBALL',
	faces: {
		score: forTeam('SCORE', (t, set, s) => spec(s.teams[t].color, s.teams[t].short, signed(set.delta), String(s.scores[t].score))),
		foul: forTeam('FOUL', (t, set, s) => {
			const hot = s.scores[t].fouls >= s.rules.bonusAt;
			return spec(s.teams[t].color, `${s.teams[t].short} FOUL`, signed(set.delta), String(s.scores[t].fouls), hot ? GOLD : undefined);
		}),
		timeout: forTeam('TIMEOUT', (t, set, s) => {
			const kind = set.kind ?? '60';
			return spec(s.teams[t].color, s.teams[t].short, `${kind}s TO`, String(kind === '60' ? s.scores[t].to60 : s.scores[t].to30));
		}),
		clock: (_set, s, now) => {
			const running = s.clock.runningSince !== null;
			return spec(running ? '#1f7a3a' : '#7a1f1f', 'CLOCK', fmtClock(clockRemaining(s.clock, now)), running ? 'RUNNING' : 'STOPPED');
		},
		period: (_set, s) => spec(NEUTRAL, 'PERIOD', 'NEXT', periodLabel(s.period, s.rules.periods)),
		doubleFoul: () => spec(NEUTRAL, 'DOUBLE', 'FOUL'),
		clockAdjust: (set, s, now) => spec(NEUTRAL, 'CLOCK', adjustLabel(set.seconds), fmtClock(clockRemaining(s.clock, now))),
	},
	action: basketball,
	dryRun: false,
};

// in this order; a kind's inert face is named for the first sport with a face for it
export const SPORT_KEYS: { [K in Sport]: SportKeys<SportState<K>> } = {
	basketball: BASKETBALL_KEYS,
	soccer: SOCCER_KEYS,
	volleyball: VOLLEYBALL_KEYS,
	baseball: BASEBALL_KEYS,
	football: FOOTBALL_KEYS,
};

const ORDER: readonly Sport[] = ['basketball', 'soccer', 'volleyball', 'baseball', 'football'];

// TypeScript cannot match SPORT_KEYS[sport] to a state of that sport, so callers get the table with the states unioned
const keysOf = (sport: Sport): SportKeys<GameState> => SPORT_KEYS[sport] as unknown as SportKeys<GameState>;

export const homeSport = (kind: KeyKind): Sport => ORDER.find((sport) => keysOf(sport).faces[kind]) ?? 'basketball';

const visibility = (s: GameState): KeySpec => spec(s.visible ? '#1f7a3a' : '#3a3b42', 'BUG', s.visible ? 'LIVE' : 'HIDDEN');

const TEAMS: readonly string[] = ['home', 'away'];

const noteText = (set: KeySettings): string => (typeof set.text === 'string' ? set.text.trim() : '');

// a key with its own text shows that note; a blank key shows and hides the last note saved in the control panel
function noteFace(set: KeySettings, s: GameState): KeySpec {
	const own = noteText(set);
	const { text, team } = own ? { text: own, team: set.noteTeam } : s.note;
	const bg = team === 'home' || team === 'away' ? s.teams[team].color : NEUTRAL;
	if (!text.trim()) return spec(bg, 'NOTE', 'NONE', 'SAVED');
	const next = s.note.until === null ? 'SHOW' : 'HIDE';
	return spec(bg, 'NOTE', text.slice(0, NOTE_CHARS), own ? undefined : next);
}

function noteAction(set: KeySettings, s?: GameState): unknown {
	if (noteText(set)) return { type: 'note', text: set.text, team: TEAMS.includes(set.noteTeam ?? '') ? set.noteTeam : 'none' };
	if (!s?.note.text.trim()) return null;
	return s.note.until === null ? { type: 'note', text: s.note.text, team: s.note.team } : { type: 'hideNote' };
}

const SHARED_FACES: Partial<Record<KeyKind, (set: KeySettings, s: GameState) => KeySpec>> = {
	visibility: (_set, s) => visibility(s),
	note: noteFace,
	horn: () => spec(NEUTRAL, 'SOUND', 'HORN'),
	...SHOW_FACES,
};

// a Next Period key set to go back a period
const goesBack = (kind: KeyKind, set: KeySettings): boolean => kind === 'period' && Number(set.step) === -1;

// a layout key of a sport other than the loaded game's
const waiting = (kind: KeyKind, set: KeySettings, loaded: Sport): set is KeySettings & { sport: Sport } =>
	set.sport !== undefined && set.sport !== loaded && !SHARED_FACES[kind] && Object.hasOwn(SPORT_KEYS, set.sport);

// the sport this key loads: a layout's Next Period key, while another sport is loaded
export const sportToLoad = (kind: KeyKind, set: KeySettings, loaded: Sport): Sport | null =>
	(kind === 'period' && !goesBack(kind, set) && waiting(kind, set, loaded) ? set.sport : null);

// readable but dim; the Next Period key offers to load the sport
function waitingFace(kind: KeyKind, set: KeySettings & { sport: Sport }, s: GameState, now: number): KeySpec {
	if (sportToLoad(kind, set, s.sport)) return loadFace(keysOf(set.sport).label);
	return dimmed(keySpecFor(kind, set, IDLE_GAME[set.sport](s.teams), now));
}

export function keySpecFor(kind: KeyKind, settings: KeySettings, s: GameState, now: number): KeySpec {
	const shared = SHARED_FACES[kind];
	if (shared) return shared(settings, s);
	if (waiting(kind, settings, s.sport)) return waitingFace(kind, settings, s, now);
	const build = keysOf(s.sport).faces[kind];
	if (!build) return inertFace(keysOf(homeSport(kind)).label);
	const face = build(settings, s, now);
	return goesBack(kind, settings) ? { ...face, main: 'PREV' } : face;
}

const esc = (t: string): string =>
	t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

const FONT = "font-family=\"'Barlow Condensed', Arial, sans-serif\" font-weight=\"700\" text-anchor=\"middle\"";

const label = (fg: string, y: number, size: number, text: string): string =>
	`<text x="72" y="${y}" font-size="${size}" fill="${fg}" ${FONT}>${esc(text)}</text>`;

const USABLE = 128;
// Arial Bold's widths, rounded up; the key may fall back to Arial
const charEm = (c: string): number => (/[MW]/.test(c) ? 0.94 : /[GOQ]/.test(c) ? 0.78 : /[A-Z]/.test(c) ? 0.72 : /[ :.,'|-]/.test(c) ? 0.34 : 0.6);
const textEm = (t: string): number => [...t].reduce((sum, c) => sum + charEm(c), 0);

// long text shrinks so it stays inside the key
const fitSize = (t: string, max: number): number => Math.max(12, Math.min(max, Math.floor(USABLE / Math.max(1, textEm(t)))));
export const mainSize = (t: string): number => fitSize(t, 64);
export const labelSize = (t: string): number => fitSize(t, 26);

export function renderKeySvg(k: KeySpec): string {
	const frame = k.highlight ? `<rect x="4" y="4" width="136" height="136" fill="none" stroke="${k.highlight}" stroke-width="8"/>` : '';
	const body = [
		label(k.fg, 34, labelSize(k.top), k.top),
		label(k.fg, 94, mainSize(k.main), k.main),
		k.bottom ? label(k.fg, 130, labelSize(k.bottom), k.bottom) : '',
	].join('');
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><rect width="144" height="144" fill="${esc(k.bg)}"/>${frame}${body}</svg>`;
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// kinds that mean the same thing in every sport
function shared(kind: KeyKind, set: KeySettings, s?: GameState): unknown {
	if (goesBack(kind, set)) return { type: 'period', step: -1 };
	switch (kind) {
		case 'clock': return { type: 'clockToggle' };
		case 'visibility': return { type: 'visible' };
		case 'note': return noteAction(set, s);
		case 'horn': return { type: 'horn' };
		case 'slate': case 'lower': case 'clearShow': return showAction(kind, set);
		case 'clockAdjust': return set.seconds === undefined || set.seconds === '' ? null : { type: 'clockNudge', ms: Number(set.seconds) * 1000 };
		default: return undefined;
	}
}

// a kind with no face in the sport is inert there, so its press does nothing
const hasFace = (sport: Sport, kind: KeyKind): boolean => SHARED_FACES[kind] !== undefined || keysOf(sport).faces[kind] !== undefined;

// null when settings are incomplete, out of range, or the key is inert in the sport
export function actionFor(kind: KeyKind, settings: KeySettings, sport: Sport = 'basketball', state?: GameState): Action | null {
	if (!hasFace(sport, kind) || waiting(kind, settings, sport)) return null;
	const common = shared(kind, settings, state);
	if (common !== undefined) return parseAction(common);
	return parseAction(keysOf(sport).action(kind, settings, state));
}

// a clock press outside timed periods, a kick outside the shootout or after it is decided, or an undo with none to take back
function refused(s: GameState | undefined, a: Action): boolean {
	if (s?.sport !== 'soccer') return false;
	if (a.type === 'clockToggle' || a.type === 'clockNudge') return !isTimed(periodOf(s));
	if (a.type === 'pk') return !pkAllowed(s, a.team);
	return a.type === 'pkUndo' && s.scores[a.team].pk.length === 0;
}

type PressHub = { dispatch(a: Action): void; getState?(): GameState };

// a sport with dryRun must change the state, or the key alerts
const changes = (s: GameState, a: Action): boolean => {
	const r = reduce(s, a, Date.now());
	return r.state !== s || r.events.length > 0;
};

// one press = one dispatch; false means the key shows an alert instead
export function pressKey(hub: PressHub, kind: KeyKind, settings: KeySettings): boolean {
	const state = hub.getState?.();
	const action = actionFor(kind, settings, state?.sport, state);
	if (!action || refused(state, action)) return false;
	if (state && keysOf(state.sport).dryRun && !changes(state, action)) return false;
	hub.dispatch(action);
	return true;
}
