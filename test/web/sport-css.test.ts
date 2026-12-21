import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A sport's stylesheet may size and place a logo and nothing else: every logo sits on the circle the setup page paints into the file.
const STATIC = 'com.branham.scorebug.sdPlugin/static';
const SPORTS = ['volleyball', 'baseball', 'football'] as const;
const LOGO_BANNED = ['background', 'border', 'border-radius', 'box-shadow', 'filter', 'padding'];

interface Rule { selectors: string[]; props: string[] }

const stripComments = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, '');

function rules(text: string): Rule[] {
	const flat = stripComments(text).replace(/@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
	return [...flat.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({
		selectors: sel.split(',').map((x) => x.trim()).filter(Boolean),
		props: body.split(';').map((d) => d.split(':')[0].trim()).filter(Boolean),
	}));
}

const unscoped = (text: string, sport: string): string[] =>
	rules(text).flatMap((r) => r.selectors).filter((s) => !s.startsWith(`.bug.${sport}`));

const unprefixed = (text: string, sport: string): string[] =>
	[...stripComments(text).matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]).filter((n) => !n.startsWith(`${sport}-`));

const logoPaint = (text: string): string[] => rules(text).filter((r) => r.selectors.some((s) => /(^|\s)(img)?\.logo$/.test(s)))
	.flatMap((r) => r.props.filter((p) => LOGO_BANNED.includes(p)));

// the plate logo's size is the --plate-logo variable; the note-up offsets are computed from it
const plateLogoSized = (text: string): string[] => rules(text)
	.filter((r) => r.selectors.some((s) => /\.c-plate\b[^,]*\.logo$/.test(s)))
	.flatMap((r) => r.props.filter((p) => p === 'width' || p === 'height'));

describe.each(['soccer', ...SPORTS])('%s.css plate logo', (sport) => {
	it('sizes the plate logo through --plate-logo, not width or height', () => {
		expect(plateLogoSized(readFileSync(`${STATIC}/${sport}.css`, 'utf8'))).toEqual([]);
	});
});

describe.each(SPORTS)('%s.css', (sport) => {
	const text = (): string => readFileSync(`${STATIC}/${sport}.css`, 'utf8');

	it('scopes every selector to .bug.<sport>', () => expect(unscoped(text(), sport)).toEqual([]));
	it('names every @keyframes <sport>-...', () => expect(unprefixed(text(), sport)).toEqual([]));
	it('sets nothing but size and place on a logo', () => expect(logoPaint(text())).toEqual([]));
});

describe('the rule checks', () => {
	const sample = '.bug.x img.logo { padding: 2px; width: 9px } .x { color: red } @keyframes spin { from { opacity: 0 } to { opacity: 1 } }';

	it('see a stray selector, a stray keyframe name and paint on a logo', () => {
		expect(unscoped(sample, 'x')).toEqual(['.x']);
		expect(unprefixed(sample, 'x')).toEqual(['spin']);
		expect(logoPaint(sample)).toEqual(['padding']);
	});

	it('see width or height on the plate logo, and pass the variable', () => {
		expect(plateLogoSized('.bug.x .c-plate .logo { width: 9px; height: 9px; margin-top: 1px }')).toEqual(['width', 'height']);
		expect(plateLogoSized('.bug.x .c-plate { --plate-logo: 80px } .bug.x .c-plate .logo { margin-top: -22px } .bug.x .c-plate .logo.mono b { width: 3px }')).toEqual([]);
	});

	it('pass a clean sheet', () => {
		expect(unscoped('.bug.x .a, .bug.x .b { top: 0 } @keyframes x-in { to { top: 1px } }', 'x')).toEqual([]);
		expect(unprefixed('@keyframes x-in { to { top: 1px } }', 'x')).toEqual([]);
		expect(logoPaint('.bug.x .logo { width: 9px; top: 1px }')).toEqual([]);
	});
});
