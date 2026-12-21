import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// User decision (December 20, 2026): type sizes, margins and padding are the same in every sport. bug.css holds them.

const SPORTS = ['soccer', 'volleyball', 'baseball', 'football'];
const SHARED: [RegExp, RegExp][] = [
	[/^(\.c-plate|\.b-row) \.(name|score|logo)$/, /^(font-size|letter-spacing|width|height|min-width: \d|margin-top: -)/],
	[/^\.(c-center|b-side) \.(per|time)$/, /^font-size/],
	[/^\.c-plate( \.logo)?$/, /^(--plate-logo|height)/],
	[/^\.c-plate(\.left|\.right)? > \.in$/, /^(padding|gap)/],
	[/^\.b-row \.mid$/, /^padding/],
	[/^\.callout( \.(shape|words|big|who|ring))?$/, /^(font-size|letter-spacing|gap|padding|height|--ring)/],
];

function overrides(sport: string): string[] {
	const css = readFileSync(`com.branham.scorebug.sdPlugin/static/${sport}.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, list, body]) => list.split(',').flatMap((raw) => {
		const selector = raw.trim().replace(/^\.bug\.\w+(\.[bc])? /, '');
		const props = SHARED.filter(([s]) => s.test(selector)).map(([, p]) => p);
		return body.split(';').map((d) => d.trim()).filter((d) => props.some((p) => p.test(d))).map((d) => `${raw.trim()} { ${d} }`);
	}));
}

describe('every sport uses the shared sizes', () => {
	it.each(SPORTS)('%s sets none of its own', (sport) => {
		expect(overrides(sport)).toEqual([]);
	});
});
