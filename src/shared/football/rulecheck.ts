import { FB_RANGES } from './constants';

export const MERCY_FROM = ['q4', 'h2', 'last2'] as const;
export const MODES = ['football', 'flag'] as const;
export const PERIOD_ID = /^(Q[1-4]|HT|FT|OT([1-9]|1\d|20))$/;

type RangeKey = keyof typeof FB_RANGES;

// one check of a rule value for the parser, the reducer and the saved-state check
export function validRule(key: string, value: unknown): boolean {
	if (key === 'mode') return MODES.some((m) => m === value);
	if (key === 'overtime') return typeof value === 'boolean';
	if (key === 'mercyFrom') return MERCY_FROM.some((m) => m === value);
	if (!Object.hasOwn(FB_RANGES, key)) return false;
	const { min, max } = FB_RANGES[key as RangeKey];
	return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}
