import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { parseLayout } from '../../src/shared/layout';
import type { Sport } from '../../src/shared/types';
import { usualLayout } from '../../src/web/control/panelset';
import { document as fakeDocument } from './fake-dom';

const css = readFileSync('com.branham.scorebug.sdPlugin/static/control.css', 'utf8');
const SPORTS: Sport[] = ['basketball', 'soccer', 'volleyball', 'baseball', 'football'];

let panelsFor: typeof import('../../src/web/control/panels').panelsFor;
beforeAll(async () => {
	vi.stubGlobal('document', fakeDocument);
	vi.stubGlobal('Option', class { constructor() { return fakeDocument.createElement('option'); } });
	({ panelsFor } = await import('../../src/web/control/panels'));
});
const layoutOf = (sport: Sport, view: 'wide' | 'dock') => usualLayout(panelsFor(sport, () => undefined).panels, view);

describe('the usual layout', () => {
	it.each(SPORTS)('gives every %s card a name and a column, the same cards in both views', (sport) => {
		const wide = layoutOf(sport, 'wide');
		const dock = layoutOf(sport, 'dock');
		expect(parseLayout(wide, 'wide')).toEqual(wide);
		expect(parseLayout(dock, 'dock')).toEqual(dock);
		expect(wide.flat().sort()).toEqual(dock.flat().sort());
		expect(dock[0]).toHaveLength(panelsFor(sport, () => undefined).panels.length);
	});
	it.each(SPORTS)('puts the %s teams at the top on either side of the bug, Branham on the right', (sport) => {
		expect(layoutOf(sport, 'wide').map((col) => col[0])).toEqual(['away', 'bug', 'home']);
	});
	it('runs down a dock in the order of a game: bug, clock, teams, then the rest', () => {
		expect(layoutOf('basketball', 'dock')).toEqual([['bug', 'clock', 'away', 'home', 'fouls', 'note', 'stream', 'broadcast', 'stats', 'rules', 'reset']]);
	});
});

describe('the space between cards', () => {
	it('is one size, across and down', () => {
		for (const box of ['#app', '.board', '.col', '.banners']) {
			const rule = css.split('\n').find((l) => l.startsWith(`${box} {`));
			expect(rule, box).toContain('gap: var(--space)');
		}
	});
});
