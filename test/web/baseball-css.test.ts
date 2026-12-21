import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const CSS = readFileSync('com.branham.scorebug.sdPlugin/static/control.css', 'utf8');
const slot = (): string => CSS.slice(CSS.indexOf('/* baseball dock */'), CSS.indexOf('/* football dock */'));
const selectors = (): string[] => [...slot().matchAll(/^([^/{\n][^{]*)\{/gm)].map((m) => m[1].trim());

describe('baseball dock css', () => {
	it('paints a pressed base in the play card', () => {
		expect(slot()).toMatch(/\.baseball-play button\[aria-pressed="true"\]\s*\{[^}]*var\(--bonus\)[^}]*var\(--ink\)/);
	});
	it('scopes every rule to a baseball card', () => {
		const loose = selectors().flatMap((s) => s.split(',')).map((s) => s.trim()).filter((s) => !/^\.baseball-/.test(s));
		expect(loose).toEqual([]);
	});
});
