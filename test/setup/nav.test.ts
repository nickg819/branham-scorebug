import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DESIGN_NAMES } from '../../src/shared/constants';

const PAGES = ['index.html', 'game-setup.html', 'checklist.html', 'running.html'];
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
	it('opens on the setup guide, and the old guide address goes there', () => {
		expect(page('index.html')).toContain('<h1>Setup guide</h1>');
		expect(page('guide.html')).toContain('content="0; url=index.html"');
	});
	it('offers the plugin only in the one-time setup, which folds away', () => {
		const once = /<details[^>]*id="once" open>([\s\S]*?)<\/details>/.exec(page('index.html'))?.[1] ?? '';
		expect(once).toContain('data-release');
		expect(PAGES.map((f) => page(f).split('data-release').length - 1)).toEqual([1, 0, 0, 0]);
		expect(page('index.html')).toContain('src="release.js"');
	});
});

describe('setup form order', () => {
	it('leads with the game, then the teams, then the rules', () => {
		expect(readFileSync('src/setup/setup-page.ts', 'utf8')).toContain('form.append(game, away.root, home.root, rules)');
	});
	it('names the designs by size and place', () => {
		expect(DESIGN_NAMES).toEqual({ c: 'Large, Bottom 1/3', b: 'Small, Upper Left' });
	});
});
