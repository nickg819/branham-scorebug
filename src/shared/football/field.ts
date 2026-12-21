import { other } from '../rules';
import type { Team } from '../types';
import type { Ball, FootballMode } from './types';

type Down = 1 | 2 | 3 | 4;
type Try = { yd: number; label: string; name: string };

export interface Field {
	len: number;
	mid: string;
	start: number | null;
	zones: number[] | null;
	safetyKick: string;
	tries: Record<1 | 2, Try>;
	fouls: Array<[string, number, ('af' | 'lod')?]>;
	kicking: boolean;
}

export interface Foul {
	name: string;
	yards: number;
	team: Team;
	effect: 'none' | 'af' | 'lod';
}

const COMMON_FOULS: Field['fouls'] = [['FALSE START', 5], ['OFFSIDE', 5], ['ENCROACHMENT', 5], ['DELAY OF GAME', 5], ['ILLEGAL FORMATION', 5]];

export const FIELDS: Record<FootballMode, Field> = {
	football: {
		len: 100, mid: '50', start: null, zones: null, safetyKick: 'FREE KICK', kicking: true,
		tries: { 1: { yd: 3, label: 'PAT', name: 'PAT' }, 2: { yd: 3, label: '2-PT TRY', name: '2-POINT TRY' } },
		fouls: [...COMMON_FOULS, ['ILLEGAL MOTION', 5], ['INTENTIONAL GROUNDING', 5, 'lod'], ['HOLDING', 10], ['ILLEGAL BLOCK IN THE BACK', 10],
			['PASS INTERFERENCE', 15], ['PERSONAL FOUL', 15], ['FACEMASK', 15], ['HORSE-COLLAR', 15], ['ROUGHING THE PASSER', 15, 'af'],
			['ROUGHING THE KICKER', 15, 'af'], ['UNSPORTSMANLIKE CONDUCT', 15]],
	},
	flag: {
		len: 80, mid: 'MIDFIELD', start: 14, zones: [20, 40, 60, 80], safetyKick: 'SAFETY KICK', kicking: false,
		tries: { 1: { yd: 3, label: '1-PT TRY', name: '1-POINT TRY' }, 2: { yd: 10, label: '2-PT TRY', name: '2-POINT TRY' } },
		fouls: [...COMMON_FOULS, ['ILLEGAL USE OF HANDS', 10], ['HOLDING', 10], ['ILLEGAL CONTACT', 10], ['INTENTIONAL GROUNDING', 0, 'lod']],
	},
};

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

// p is yards from the offense's own goal line; the line to gain is 10 on, or the next zone line in flag
export function lineToGain(f: Field, p: number): number {
	return f.zones ? (f.zones.find((z) => z > p) ?? f.len) : Math.min(f.len, p + 10);
}

export function newSeries(f: Field, off: Team, p: number, down: Down = 1): Ball {
	const spot = clamp(p, 1, f.len - 1);
	return { off, p: spot, ltg: lineToGain(f, spot), down, phase: 'downs' };
}

// an overtime series: goal to go from the opponent's otSpot, whatever the spot
export function otSeries(f: Field, off: Team, otSpot: number): Ball {
	return { ...newSeries(f, off, f.len - otSpot), ltg: f.len };
}

// 'WG 35', 'BHS 22', '50' or 'MIDFIELD'
export function spotText(f: Field, b: Ball, shorts: Record<Team, string>): string {
	const half = f.len / 2;
	const p = Math.round(b.p);
	if (p === half) return f.mid;
	return p < half ? `${shorts[b.off]} ${p}` : `${shorts[other(b.off)]} ${f.len - p}`;
}

const ORD = ['', '1ST', '2ND', '3RD', '4TH'];

export function downText(f: Field, b: Ball): string {
	const togo = b.ltg >= f.len ? 'GOAL' : Math.max(1, Math.ceil(b.ltg - b.p));
	return `${ORD[b.down]} & ${togo}`;
}

// the other team's series where the ball is
export function flip(f: Field, b: Ball): Ball {
	return newSeries(f, other(b.off), f.len - b.p);
}

// a play from scrimmage: a first down, the next down, or a turnover on downs after 4th down
export function gain(f: Field, b: Ball, yards: number): { ball: Ball; result: 'first' | 'next' | 'turnover' } {
	const p = clamp(b.p + yards, 1, f.len - 1);
	if (p >= b.ltg) return { ball: newSeries(f, b.off, p), result: 'first' };
	if (b.down < 4) return { ball: { ...b, p, down: (b.down + 1) as Down }, result: 'next' };
	return { ball: flip(f, { ...b, p }), result: 'turnover' };
}

// half the distance to the goal when the full penalty would take the ball more than halfway there
const penaltyYards = (yards: number, room: number): number => (yards > room / 2 ? room / 2 : yards);

/* Enforced from the previous spot: against the offense the ball goes back (and loses a down where the foul says so);
   against the defense it goes forward, to a first down if it reaches the line to gain or the foul carries one. */
export function enforce(f: Field, b: Ball, foul: Foul): { ball: Ball; first: boolean } {
	const onOffense = foul.team === b.off;
	const moved = onOffense ? b.p - penaltyYards(foul.yards, b.p) : b.p + penaltyYards(foul.yards, f.len - b.p);
	const p = clamp(Math.round(moved), 1, f.len - 1);
	const downs = b.phase === 'downs';
	if (!onOffense && downs && (foul.effect === 'af' || p >= b.ltg)) return { ball: newSeries(f, b.off, p), first: true };
	const down = onOffense && downs && foul.effect === 'lod' ? (Math.min(4, b.down + 1) as Down) : b.down;
	return { ball: { ...b, p, down }, first: false };
}
