import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DESIGN_NAMES } from '../../src/shared/constants';
import { sportHint } from '../../src/setup/page/sports';

const PAGES = ['index.html', 'guide.html', 'checklist.html', 'running.html'];
const page = (f: string): string => readFileSync(`site/${f}`, 'utf8');
const nav = (f: string): string => /<body>\s*(<nav[\s\S]*?<\/nav>)/.exec(page(f))?.[1] ?? '';

describe('site navigation', () => {
	it('is the same first thing on every page, apart from the current page mark', () => {
		const plain = PAGES.map((f) => nav(f).replace(' aria-current="page"', ''));
		expect(plain[0].match(/<a /g)).toHaveLength(4);
		expect(new Set(plain).size).toBe(1);
	});
	it.each(PAGES)('%s marks itself, and loads the shared styles', (f) => {
		expect(nav(f).match(/aria-current/g)).toHaveLength(1);
		expect(nav(f)).toContain(`href="${f}" aria-current="page"`);
		expect(page(f)).toContain('href="nav.css"');
	});
	it('offers the plugin only in the one-time setup, which folds away', () => {
		const once = /<details[^>]*id="once" open>([\s\S]*?)<\/details>/.exec(page('guide.html'))?.[1] ?? '';
		expect(once).toContain('data-release');
		expect(PAGES.map((f) => page(f).split('data-release').length - 1)).toEqual([0, 1, 0, 0]);
		expect(page('guide.html')).toContain('src="release.js"');
	});
});

describe('setup form order', () => {
	it('leads with the game, then the teams, then the rules', () => {
		expect(readFileSync('src/setup/setup-page.ts', 'utf8')).toContain('form.append(game, away.root, home.root, rules)');
	});
	it('names the designs by size and place', () => {
		expect(DESIGN_NAMES).toEqual({ c: 'Large, Bottom 1/3', b: 'Small, Upper Left' });
	});
	it('says which plugin a sport needs, and nothing for basketball', () => {
		expect(sportHint('basketball')).toBe('');
		expect(sportHint('soccer')).toMatch(/^Soccer needs/);
		expect(sportHint('volleyball')).toMatch(/^Volleyball needs/);
	});
});
