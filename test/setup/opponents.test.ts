import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BRANHAM } from '../../src/shared/constants';
import { MASCOT_MAX, SHORT_MAX } from '../../src/shared/limits';
import { clashes, contrastRatio } from '../../src/setup/colors';
import { opponentChoices, presetLogoPath, presetTeam, PRESETS, type Preset } from '../../src/setup/opponents';
import type { Remembered } from '../../src/setup/remembered';

const HEX = /^#[0-9a-f]{6}$/;
const CLOCK = '#0f1015';
const NAME_FITS = 16; // longer names do not fit the bug

function saved(name: string): Remembered {
	return { team: { name, short: 'X', color: '#123456', dark: '#0a1a2a', accent: '#ffffff', logo: null }, logoDataUrl: null };
}

describe('PRESETS', () => {
	it('has 43 schools with unique ids, names and short names', () => {
		expect(PRESETS).toHaveLength(43);
		expect(new Set(PRESETS.map((p) => p.id)).size).toBe(43);
		expect(new Set(PRESETS.map((p) => p.name)).size).toBe(43);
		expect(new Set(PRESETS.map((p) => p.short)).size).toBe(43);
	});

	it.each(PRESETS)('$id fits the name limits and uses plain hex colors', (p: Preset) => {
		expect(p.name).toBe(p.name.trim().toUpperCase());
		expect(p.name.length).toBeGreaterThan(0);
		expect(p.name.length).toBeLessThanOrEqual(NAME_FITS);
		expect(p.short).toMatch(/^[A-Z]+$/);
		expect(p.short.length).toBeLessThanOrEqual(SHORT_MAX);
		expect(presetTeam(p).mascot).toBe(p.mascot.toUpperCase());
		expect(p.mascot.length).toBeLessThanOrEqual(MASCOT_MAX);
		for (const c of [...p.colors, p.plate, p.accent]) expect(c).toMatch(HEX);
		expect(p.colors).toContain(p.plate);
		expect([...p.colors, '#ffffff']).toContain(p.accent);
	});

	it.each(PRESETS)('$id has a logo file', (p: Preset) => {
		expect(existsSync(`site/${presetLogoPath(p)}`)).toBe(true);
	});

	it.each(PRESETS)('$id plate reads white text, stands apart from Branham and the clock block', (p: Preset) => {
		const t = presetTeam(p);
		for (const c of [t.color, t.dark, t.accent]) expect(c).toMatch(HEX);
		expect(contrastRatio(t.color, '#ffffff')).toBeGreaterThanOrEqual(4.5);
		expect(clashes(t.color, BRANHAM.color)).toBe(false);
		expect(clashes(t.color, CLOCK)).toBe(false);
	});
});

describe('opponentChoices', () => {
	it('lists every preset alphabetically by school name only', () => {
		const { presets, saved: mine } = opponentChoices(PRESETS, []);
		expect(presets).toHaveLength(43);
		const names = presets.map((c) => (c.kind === 'preset' ? c.preset.name : ''));
		expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
		expect(presets.map((c) => c.label)).toContain('Willow Glen');
		expect(presets.every((c) => !/\(|\d/.test(c.label))).toBe(true);
		expect(presets.map((c) => c.label)).toContain('Menlo-Atherton');
		expect(mine).toEqual([]);
	});

	it('lets a saved team with a preset name take that row, case ignored', () => {
		const edited = saved('willow glen');
		const { presets, saved: mine } = opponentChoices(PRESETS, [edited, saved('LYNBROOK')]);
		const row = presets.find((c) => c.label === 'Willow Glen');
		expect(row).toMatchObject({ kind: 'saved', saved: edited });
		expect(presets).toHaveLength(43);
		expect(mine.map((c) => c.label)).toEqual(['LYNBROOK']);
	});
});
