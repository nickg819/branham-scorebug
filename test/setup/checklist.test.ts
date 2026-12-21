import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const page = readFileSync('site/checklist.html', 'utf8');
const items = [...page.matchAll(/<li(?: [^>]*)?>([\s\S]*?)<\/li>/g)].map((m) => m[1]);

describe('game-day checklist', () => {
	it('has a real checkbox in every item', () => {
		expect(items.length).toBeGreaterThan(10);
		items.forEach((i) => expect(i).toMatch(/^<label><input type="checkbox" autocomplete="off"> \S.*<\/label>$/));
	});
	it('has no two items with the same words, since checks are saved by them', () => {
		expect(new Set(items).size).toBe(items.length);
	});
	it('loads the script that saves the checks', () => {
		expect(page).toContain('src="checklist.js"');
	});
	it('tags steps only with sports the picker offers, and gives every sport at least one of its own', () => {
		const offered = [...page.matchAll(/<option value="(\w+)"/g)].map((m) => m[1]);
		const tagged = new Set([...page.matchAll(/data-sport="([^"]+)"/g)].flatMap((m) => m[1].split(' ')));
		expect([...tagged].sort()).toEqual([...offered].sort());
	});
	it('starts on "Select sport" with the list hidden', () => {
		expect(page).toMatch(/<select id="sport"[^>]*>\s*<option value="">Select sport<\/option>/);
		expect(page).toContain('id="list" hidden');
	});
});
