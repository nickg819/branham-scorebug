import type { Design } from '../types';
import { DOT } from './constants';
import { CARD_SPEC, isDeciding, target } from './rules';
import type { VbCall, VbCardKind, VolleyballRules } from './types';

const join = (...parts: (string | false | null)[]): string => parts.filter(Boolean).join(DOT).toUpperCase();

export const callText = (call: VbCall, who: string): string => join(call, who);

export const cardText = (kind: VbCardKind, who: string, pointTo: string | null): string =>
	join(CARD_SPEC[kind].head, who, pointTo && `POINT ${pointTo}`);

export const setWonText = (name: string, set: number, line: string): string => join(`${name} WINS SET ${set}`, line);

export const matchWonText = (name: string, sets: string): string => join('FINAL', `${name} WINS ${sets}`);

// design C's TIMEOUT cell already says TIMEOUT, so its strip only says who and how many are left
export function timeoutText(name: string, left: number, design: Design): string {
	const n = left ? `${left}` : 'NO';
	if (design === 'b') return join('TIMEOUT', name, `${n} LEFT`);
	return join(name, `${n} TIMEOUT${left === 1 ? '' : 'S'} LEFT`);
}

export const subText = (name: string, n: number, max: number): string => join(name, `SUB ${n} OF ${max}`);

export function setStartText(r: VolleyballRules, index: number, serverName: string): string {
	const lead = isDeciding(r, index) ? join('DECIDING SET', `TO ${target(r, index)}`) : `SET ${index + 1}`;
	return join(lead, `${serverName} SERVES`);
}
