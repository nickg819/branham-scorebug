import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (f: string): string => readFileSync(`site/${f}`, 'utf8');
const page = read('running.html');
const options = (html: string): string[] => [...html.matchAll(/<option value="(\w*)">[^<]*<\/option>/g)].map((m) => m[0]);

describe('running a game page', () => {
	it('starts on "Select sport" with everything hidden, and offers the same sports as the checklist', () => {
		expect(options(page)[0]).toBe('<option value="">Select sport</option>');
		expect(options(page)).toEqual(options(read('checklist.html')));
		expect(page).toContain('id="control" hidden');
	});
	it('has one hidden section for every sport it offers', () => {
		const offered = [...page.matchAll(/<option value="(\w+)"/g)].map((m) => m[1]);
		const groups = [...page.matchAll(/<section class="g-group" data-sport="([\w ]+)" aria-labelledby="(\S+)" hidden>/g)];
		const own = groups.filter((m) => m[2] !== 'g-broadcast').flatMap((m) => m[1].split(' '));
		expect([...own].sort()).toEqual([...offered].sort());
		const shared = groups.find((m) => m[2] === 'g-broadcast')?.[1].split(' ') ?? [];
		expect([...shared].sort()).toEqual([...offered].sort()); // Broadcast graphics shows for every sport
	});
	it('gives both local addresses ahead of the sports', () => {
		expect(page).toContain('href="http://127.0.0.1:41530/bug"');
		const at = page.indexOf('href="http://127.0.0.1:41530/control"');
		expect(at).toBeGreaterThan(0);
		expect(at).toBeLessThan(page.indexOf('data-sport='));
	});
	it('is the only page with the running instructions', () => {
		expect(read('index.html')).not.toMatch(/<h2[^>]*>Running /);
		expect(page.match(/<section/g)).toHaveLength(page.match(/<\/section>/g)?.length ?? 0);
	});
	it('has a topic list for the script to fill, with a card title for every topic', () => {
		expect(page).toContain('<nav class="g-topics" id="topics" aria-label="Topics" hidden></nav>');
		expect(page.match(/<h3>/g)?.length).toBeGreaterThan(25);
		expect(page).not.toMatch(/<h3 id=/);
	});
});
