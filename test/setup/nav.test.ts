import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const PAGES = ['index.html', 'guide.html', 'checklist.html'];
const page = (f: string): string => readFileSync(`site/${f}`, 'utf8');
const nav = (f: string): string => /<body>\s*(<nav[\s\S]*?<\/nav>)/.exec(page(f))?.[1] ?? '';

describe('site navigation', () => {
	it('is the same first thing on every page, apart from the current page mark', () => {
		const plain = PAGES.map((f) => nav(f).replace(' aria-current="page"', ''));
		expect(plain[0]).toContain('data-release');
		expect(new Set(plain).size).toBe(1);
	});
	it.each(PAGES)('%s marks itself, and loads the shared styles and the download link', (f) => {
		expect(nav(f).match(/aria-current/g)).toHaveLength(1);
		expect(nav(f)).toContain(`href="${f}" aria-current="page"`);
		expect(page(f)).toContain('href="nav.css"');
		expect(page(f)).toContain('src="release.js"');
	});
});
