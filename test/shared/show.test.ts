import { describe, expect, it } from 'vitest';
import { parseAction } from '../../src/shared/actions';
import { DEFAULT_PACK, packToGame, parseGamePack } from '../../src/shared/gamepack';
import { IDLE_GAME } from '../../src/shared/idle';
import { reduce } from '../../src/shared/reducer';
import { LOWER_HOLD_MS, checkShow, freshShow, slateTitle, type ShowContent } from '../../src/shared/show';
import type { Action, GameState, Sport } from '../../src/shared/types';

const CONTENT: ShowContent = {
	announcer: 'PAT LEE',
	startAt: null,
	messages: ['SENIOR NIGHT', 'THANKS FOR WATCHING', 'GO BRUINS'],
	sponsors: [{ name: 'Joe’s Pizza', logo: '/sponsors/1.png' }, { name: 'Bruin Boosters', logo: null }],
};

const withContent = (s: GameState, c: ShowContent = CONTENT): GameState => ({ ...s, show: freshShow(c) });
const game = (sport: Sport = 'basketball'): GameState => withContent(IDLE_GAME[sport](DEFAULT_PACK.teams as never));
const run = (s: GameState, now: number, ...actions: Action[]): GameState => actions.reduce((st, a) => reduce(st, a, now).state, s);

describe('slates', () => {
	it('the same slate takes it down, another replaces it', () => {
		let s = run(game(), 0, { type: 'slate', kind: 'technical' });
		expect(s.show.slate).toBe('technical');
		s = run(s, 0, { type: 'slate', kind: 'weather' });
		expect(s.show.slate).toBe('weather');
		expect(run(s, 0, { type: 'slate', kind: 'weather' }).show.slate).toBeNull();
	});
	it('never times out', () => {
		const s = run(game(), 0, { type: 'slate', kind: 'starting' });
		expect(run(s, 3_600_000, { type: 'tick' }).show.slate).toBe('starting');
	});
	it('names the break for the sport', () => {
		expect(slateTitle('halftime', 'soccer')).toBe('HALFTIME');
		expect(slateTitle('halftime', 'volleyball')).toBe('BETWEEN SETS');
		expect(slateTitle('halftime', 'baseball')).toBe('BREAK');
	});
});

describe('lower thirds', () => {
	it('messages go in order, wrap around, and each press shows the next', () => {
		const shown: number[] = [];
		let s = game();
		for (let i = 0; i < 4; i++) {
			s = run(s, i, { type: 'lower', kind: 'message' });
			shown.push(s.show.lower?.index ?? -1);
		}
		expect(shown).toEqual([0, 1, 2, 0]);
	});
	it('skip moves past a message without showing it', () => {
		const s = run(game(), 0, { type: 'skipMessage' }, { type: 'lower', kind: 'message' });
		expect(s.show.lower).toEqual({ kind: 'message', index: 1, until: LOWER_HOLD_MS });
	});
	it('sponsors rotate on their own count', () => {
		const s = run(game(), 0, { type: 'lower', kind: 'message' }, { type: 'lower', kind: 'sponsor' }, { type: 'lower', kind: 'sponsor' });
		expect(s.show.lower?.index).toBe(1);
		expect(s.show.next).toEqual({ message: 1, sponsor: 0 });
	});
	it('the announcer toggles', () => {
		const s = run(game(), 0, { type: 'lower', kind: 'announcer' });
		expect(s.show.lower?.kind).toBe('announcer');
		expect(run(s, 1, { type: 'lower', kind: 'announcer' }).show.lower).toBeNull();
	});
	it('leaves after the hold, in every sport', () => {
		for (const sport of ['basketball', 'soccer', 'volleyball', 'baseball', 'football'] as Sport[]) {
			const s = run(game(sport), 1000, { type: 'lower', kind: 'announcer' });
			expect(run(s, 1000 + LOWER_HOLD_MS - 1, { type: 'tick' }).show.lower, sport).not.toBeNull();
			expect(run(s, 1000 + LOWER_HOLD_MS, { type: 'tick' }).show.lower, sport).toBeNull();
		}
	});
	it('a list with nothing in it changes nothing', () => {
		const s = withContent(game(), { ...CONTENT, messages: [], announcer: '' });
		expect(reduce(s, { type: 'lower', kind: 'message' }, 0).state).toBe(s);
		expect(reduce(s, { type: 'lower', kind: 'announcer' }, 0).state).toBe(s);
	});
});

describe('clear and reset', () => {
	it('clear takes everything down', () => {
		const s = run(game(), 0, { type: 'slate', kind: 'final' }, { type: 'lower', kind: 'sponsor' }, { type: 'clearShow' });
		expect([s.show.slate, s.show.lower]).toEqual([null, null]);
	});
	it('a new game keeps the content and the place in each list', () => {
		for (const sport of ['basketball', 'soccer', 'volleyball', 'baseball', 'football'] as Sport[]) {
			const s = run(game(sport), 0, { type: 'lower', kind: 'message' }, { type: 'slate', kind: 'final' }, { type: 'resetGame' });
			expect(s.show, sport).toEqual({ slate: null, lower: null, next: { message: 1, sponsor: 0 }, content: CONTENT, stat: null, stats: {}, autoCards: true, due: null, winter: false });
		}
	});
});

describe('actions from outside', () => {
	it('accepts the four kinds and refuses the rest', () => {
		expect(parseAction({ type: 'slate', kind: 'final' })).toEqual({ type: 'slate', kind: 'final' });
		expect(parseAction({ type: 'lower', kind: 'sponsor' })).toEqual({ type: 'lower', kind: 'sponsor' });
		expect(parseAction({ type: 'skipMessage' })).toEqual({ type: 'skipMessage' });
		expect(parseAction({ type: 'clearShow' })).toEqual({ type: 'clearShow' });
		expect(parseAction({ type: 'slate', kind: 'party' })).toBeNull();
		expect(parseAction({ type: 'lower', kind: 'note' })).toBeNull();
	});
});

describe('the show part of a game pack', () => {
	const pack = (show: unknown): unknown => ({ ...DEFAULT_PACK, show });
	it('is optional', () => {
		const r = parseGamePack(DEFAULT_PACK);
		expect(r.ok && r.pack.show).toBeUndefined();
		expect(packToGame(DEFAULT_PACK).show).toEqual(freshShow());
	});
	it('becomes the game content, with sponsor logos as hub addresses', () => {
		const show = { announcer: ' Pat Lee ', startAt: 1_800_000_000_000, messages: ['A', ' ', 'B'], sponsors: [{ name: 'Pizza', logo: 'sponsors/1.png' }, { name: 'Shop', logo: null }] };
		const r = parseGamePack(pack(show));
		if (!r.ok) throw new Error(r.errors.join('; '));
		expect(packToGame(r.pack).show.content).toEqual({
			announcer: 'Pat Lee', startAt: 1_800_000_000_000, messages: ['A', 'B'],
			sponsors: [{ name: 'Pizza', logo: '/sponsors/1.png' }, { name: 'Shop', logo: null }],
		});
	});
	it('names each problem', () => {
		const errors: string[] = [];
		checkShow({ announcer: 'x'.repeat(41), startAt: 'soon', messages: 'hi', sponsors: [{ name: '', logo: 'sponsors/2.png' }, {}] }, errors);
		expect(errors).toEqual([
			'show.announcer is 40 characters at most',
			'show.startAt must be a time or null',
			'show.messages must be a list',
			'show.sponsors[0].logo must be sponsors/1.png or null',
			'show.sponsors[0] needs a name or a logo',
			'show.sponsors[1] needs a name or a logo',
		]);
	});
});

describe('the Starting soon countdown', () => {
	it('counts whole seconds up, past an hour, and has no number without a time', async () => {
		const { countdownText } = await import('../../src/web/show/layer');
		expect(countdownText(100_000, 100_000 - 9_100)).toBe('COVERAGE BEGINS IN 0:10');
		expect(countdownText(10_000_000, 10_000_000 - (3600 + 125) * 1000)).toBe('COVERAGE BEGINS IN 1:02:05');
		expect(countdownText(null, 0)).toBe('COVERAGE BEGINS SHORTLY');
		expect(countdownText(5, 10)).toBe('COVERAGE BEGINS SHORTLY');
	});
});

describe('the announcer set during the game', () => {
	it('changes the name, and a blank name takes their lower third down', async () => {
		const { setAnnouncer } = await import('../../src/shared/show');
		const s = run(game(), 0, { type: 'setAnnouncer', name: ' Brayden Gassmann ' });
		expect(s.show.content.announcer).toBe('Brayden Gassmann');
		const up = run(s, 0, { type: 'lower', kind: 'announcer' });
		expect(up.show.lower?.kind).toBe('announcer');
		expect(run(up, 0, { type: 'setAnnouncer', name: '' }).show.lower).toBeNull();
		expect(setAnnouncer(s.show, 'x'.repeat(41))).toBe(s.show);
	});
	it('takes the action from the control panel', () => {
		expect(parseAction({ type: 'setAnnouncer', name: ' Pat Lee ' })).toEqual({ type: 'setAnnouncer', name: 'Pat Lee' });
		expect(parseAction({ type: 'setAnnouncer', name: 'x'.repeat(41) })).toBeNull();
		expect(parseAction({ type: 'setAnnouncer' })).toBeNull();
	});
});

describe('messages typed during the game', () => {
	const base = (msgs: string[]) => ({ ...freshShow({ announcer: '', startAt: null, messages: msgs, sponsors: [] }) });
	it('adds to the list, or shows at once', async () => {
		const { addMessage } = await import('../../src/shared/show');
		expect(addMessage(base(['A']), ' B ', false, 0).content.messages).toEqual(['A', 'B']);
		const shown = addMessage(base(['A']), 'B', true, 100);
		expect(shown.lower).toEqual({ kind: 'message', index: 1, until: 100 + LOWER_HOLD_MS });
		expect(shown.next.message).toBe(0);
	});
	it('reuses the same text and keeps a full list as it is', async () => {
		const { addMessage } = await import('../../src/shared/show');
		const again = addMessage(base(['A', 'B']), 'A', true, 0);
		expect(again.content.messages).toEqual(['A', 'B']);
		expect(again.lower?.index).toBe(0);
		const full = base(Array.from({ length: 12 }, (_, i) => `M${i}`));
		expect(addMessage(full, 'NEW', true, 0)).toBe(full);
		expect(addMessage(full, 'M3', true, 0).lower?.index).toBe(3);
		expect(addMessage(base([]), '   ', true, 0).content.messages).toEqual([]);
		expect(addMessage(base([]), 'x'.repeat(61), true, 0).content.messages).toEqual([]);
	});
	it('removes one and keeps the rest in step', async () => {
		const { removeMessage } = await import('../../src/shared/show');
		const s = { ...base(['A', 'B', 'C']), lower: { kind: 'message' as const, index: 2, until: 9 }, next: { message: 2, sponsor: 0 } };
		const r = removeMessage(s, 0);
		expect(r.content.messages).toEqual(['B', 'C']);
		expect(r.lower?.index).toBe(1);
		expect(r.next.message).toBe(1);
		expect(removeMessage(s, 2).lower).toBeNull();
		expect(removeMessage(s, 2).next.message).toBe(0);
		expect(removeMessage(s, 5)).toBe(s);
	});
	it('takes the actions from the control panel', async () => {
		const { parseAction } = await import('../../src/shared/actions');
		expect(parseAction({ type: 'addMessage', text: ' GO BRUINS ', show: true })).toEqual({ type: 'addMessage', text: 'GO BRUINS', show: true });
		expect(parseAction({ type: 'addMessage', text: '', show: true })).toBeNull();
		expect(parseAction({ type: 'addMessage', text: 'x'.repeat(61), show: false })).toBeNull();
		expect(parseAction({ type: 'removeMessage', index: 1 })).toEqual({ type: 'removeMessage', index: 1 });
		expect(parseAction({ type: 'removeMessage', index: -1 })).toBeNull();
	});
});
