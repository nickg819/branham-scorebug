import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Sport } from '../../src/shared/types';
import { ZONES, zoneOf } from '../../src/web/control/panelset';
import { asEl, document as fakeDocument, type FakeEl } from './fake-dom';

const css = readFileSync('com.branham.scorebug.sdPlugin/static/control.css', 'utf8');
const SPORTS: Sport[] = ['basketball', 'soccer', 'volleyball', 'baseball', 'football'];

let panelsFor: typeof import('../../src/web/control/panels').panelsFor;
beforeAll(async () => {
	vi.stubGlobal('document', fakeDocument);
	vi.stubGlobal('Option', class { constructor() { return fakeDocument.createElement('option'); } });
	({ panelsFor } = await import('../../src/web/control/panels'));
});

const rootsOf = (sport: Sport): FakeEl[] => panelsFor(sport, () => undefined).panels.map((p) => p.root as unknown as FakeEl);
const columnOf = (r: FakeEl): string => zoneOf(asEl(r));
const cardColumn = (sport: Sport, cls: string): string[] => rootsOf(sport).filter((r) => r.className.split(' ').includes(cls)).map(columnOf);

describe('the board on a wide screen', () => {
	it('stacks the lower cards in three columns of their own, so a tall card leaves no gap beside it', () => {
		expect(css).toContain('grid-template-areas: "away center home" "left middle right"');
		expect(css).not.toMatch(/\.z-(left|middle|right)[^{]*\{[^}]*grid-template-columns/);
	});
	it.each(SPORTS)('gives every %s card a place, with something in each lower column', (sport) => {
		const used = rootsOf(sport).map(columnOf);
		expect(used.filter((z) => !ZONES.some((known) => known === z))).toEqual([]);
		expect(used).toEqual(expect.arrayContaining(['left', 'middle', 'right']));
	});
	it.each(['basketball', 'soccer', 'volleyball'] as const)('puts Player stats beside Broadcast in %s', (sport) => {
		expect([...cardColumn(sport, 'broadcast'), ...cardColumn(sport, 'player-stats')]).toEqual(['middle', 'right']);
	});
});

describe('the board in a narrow dock', () => {
	it.each(SPORTS)('keeps the lower %s cards in the order they are listed', (sport) => {
		const lower = rootsOf(sport).map((r) => ZONES.findIndex((z) => z === columnOf(r))).filter((i) => i >= ZONES.indexOf('left'));
		expect(lower).toEqual([...lower].sort((a, b) => a - b));
	});
});
