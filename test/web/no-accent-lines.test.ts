import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BRANHAM, NFHS } from '../../src/shared/constants';
import { freshGame } from '../../src/shared/rules';
import type { TeamInfo } from '../../src/shared/types';
import { keySpecFor, renderKeySvg, type KeyKind } from '../../src/plugin/keys';

// User decision (December 20, 2026): no two-color lines near a team. The bug never uses the accent at all.

const STATIC = 'com.branham.scorebug.sdPlugin/static';
const BUG_CSS = ['bug', 'soccer', 'volleyball', 'baseball', 'football'].map((n) => `${STATIC}/${n}.css`);
const PAGE_CSS = [`${STATIC}/control.css`, 'site/setup.css'];
const ACCENT_VAR = /--(?:ta|sa|na|nca|wa|oa|eva|[\w-]*accent[\w-]*)(?![\w-])/;
const LINE_PROP = /boxShadow|border|outline|textDecoration|stroke/;

interface Decl { selector: string; prop: string; value: string }

function decls(file: string): Decl[] {
	const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, sel, body]) => body.split(';')
		.map((d) => d.split(':'))
		.filter((p) => p.length > 1)
		.map(([prop, ...rest]) => ({ selector: sel.trim(), prop: prop.trim(), value: rest.join(':').trim() })));
}

const rule = (file: string, selector: string): Decl[] => decls(file).filter((d) => d.selector === selector);

function tsFiles(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
		e.isDirectory() ? tsFiles(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : []);
}

describe('no two-color lines near a team', () => {
	it('the bug CSS sets and uses no accent variable', () => {
		const bad = BUG_CSS.flatMap((f) => decls(f).filter((d) => ACCENT_VAR.test(`${d.prop}: ${d.value}`)).map((d) => `${f}: ${d.selector} { ${d.prop} }`));
		expect(bad).toEqual([]);
	});

	it('the page CSS uses an accent variable only as a text color', () => {
		const bad = PAGE_CSS.flatMap((f) => decls(f).filter((d) => ACCENT_VAR.test(d.value)
			&& d.prop !== 'color' && !d.prop.startsWith('--')).map((d) => `${f}: ${d.selector} { ${d.prop} }`));
		expect(bad).toEqual([]);
	});

	it('no TS line puts the accent in a shadow, border, outline, underline or stroke', () => {
		const bad = [...tsFiles('src/web'), ...tsFiles('src/plugin')].flatMap((f) => readFileSync(f, 'utf8').split('\n')
			.filter((line) => /accent/.test(line) && LINE_PROP.test(line)).map((line) => `${f}: ${line.trim()}`));
		expect(bad).toEqual([]);
	});

	it('no TS sets an accent variable', () => {
		const bad = tsFiles('src/web').filter((f) => ACCENT_VAR.test(readFileSync(f, 'utf8')));
		expect(bad).toEqual([]);
	});

	it('timeout and foul pips are white for every team: solid when remaining, dim white when used', () => {
		const bug = `${STATIC}/bug.css`;
		expect(rule(bug, '.pips i')).toContainEqual({ selector: '.pips i', prop: 'background', value: '#fff' });
		expect(rule(bug, '.pips i.used')).toEqual([{ selector: '.pips i.used', prop: 'background', value: 'rgba(255,255,255,.25)' }]);
		const soccerPips = decls(`${STATIC}/soccer.css`).filter((d) => d.selector.includes('.pips') && /background|opacity/.test(d.prop));
		expect(soccerPips).toEqual([]);
		expect(readFileSync('src/web/bug/bug.ts', 'utf8')).not.toMatch(/opacity: 0?\.22/);
	});

	it("B's short name has no underline", () => {
		expect(decls(`${STATIC}/soccer.css`).filter((d) => d.selector.includes('.name::after'))).toEqual([]);
	});

	it('key faces never draw the team accent', () => {
		const wg: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#a9152b', dark: '#55000f', accent: '#fec64f', logo: null };
		const s = freshGame(NFHS, { home: BRANHAM, away: wg }, 'c');
		s.scores.away.fouls = 9;
		const kinds: KeyKind[] = ['score', 'foul', 'timeout', 'note'];
		const svgs = kinds.map((k) => decodeURIComponent(renderKeySvg(keySpecFor(k, { team: 'away', noteTeam: 'away' }, s, 0))));
		expect(svgs.filter((svg) => svg.toLowerCase().includes('#fec64f'))).toEqual([]);
	});
});
