import { unzipSync, strFromU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import { parseGamePack } from '../../src/shared/gamepack';
import { BROADCAST_KEY, emptyBroadcast, messageProblem, rememberBroadcast, rememberedBroadcast, startTime, toShow, type Store } from '../../src/setup/broadcast';
import { buildGamePack } from '../../src/setup/pack';
import { initialModel, toPack } from '../../src/setup/page/model';

const PNG = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);

function memory(): Store & { data: Map<string, string> } {
	const data = new Map<string, string>();
	return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); } };
}

describe('broadcast details on the setup page', () => {
	it('an empty card adds nothing to the pack', () => {
		expect(toShow(emptyBroadcast(), '2026-12-21')).toBeUndefined();
		expect(toPack(initialModel()).show).toBeUndefined();
	});
	it('becomes the pack show part, with sponsors in order and logos numbered by place', () => {
		const m = initialModel();
		m.game.date = '2026-12-21';
		m.broadcast = { announcer: ' Pat Lee ', start: '18:45', messages: 'Senior night\n\n  Go Bruins  \n', sponsors: [
			{ name: '', logo: null }, { name: 'Pizza', logo: PNG }, { name: 'Boosters', logo: null }] };
		const pack = toPack(m);
		expect(pack.show).toEqual({
			announcer: 'Pat Lee', startAt: new Date(2026, 11, 21, 18, 45).getTime(), messages: ['Senior night', 'Go Bruins'],
			sponsors: [{ name: 'Pizza', logo: 'sponsors/1.png' }, { name: 'Boosters', logo: null }],
		});
		expect(parseGamePack(pack).ok).toBe(true);
	});
	it('zips each sponsor logo where the pack says', () => {
		const m = initialModel();
		m.broadcast.sponsors = [{ name: 'Pizza', logo: PNG }];
		const files = unzipSync(buildGamePack(toPack(m), { home: null, away: null, sponsors: [PNG] }));
		const game = JSON.parse(strFromU8(files['Branham Scorebug Game/game.json'])) as { show: unknown };
		expect(game.show).toEqual({ announcer: '', startAt: null, messages: [], sponsors: [{ name: 'Pizza', logo: 'sponsors/1.png' }] });
		expect(files['Branham Scorebug Game/sponsors/1.png']).toEqual(PNG);
	});
	it('names a message that is too long, or too many', () => {
		expect(messageProblem('a\nb')).toBe('');
		expect(messageProblem(`ok\n${'x'.repeat(61)}`)).toBe('Message 2 is longer than 60 characters.');
		expect(messageProblem(Array.from({ length: 13 }, (_, i) => `m${i}`).join('\n'))).toBe('Keep it to 12 messages. This has 13.');
	});
	it('needs both a date and a time for the countdown', () => {
		expect(startTime('2026-12-21', '')).toBeNull();
		expect(startTime('', '18:00')).toBeNull();
		expect(startTime('2026-12-21', '07:05')).toBe(new Date(2026, 11, 21, 7, 5).getTime());
	});
	it('remembers everything but the start time, and drops what it cannot read', () => {
		const store = memory();
		expect(rememberBroadcast({ announcer: 'Pat', start: '18:00', messages: 'Hi', sponsors: [{ name: 'Pizza', logo: PNG }, { name: ' ', logo: null }] }, store)).toBe(true);
		expect(rememberedBroadcast(store)).toEqual({ announcer: 'Pat', start: '', messages: 'Hi', sponsors: [{ name: 'Pizza', logo: PNG }] });
		store.data.set(BROADCAST_KEY, '{"announcer":5,"sponsors":[{"logo":"data:text/plain,x"},{"name":"Shop"}]}');
		expect(rememberedBroadcast(store)).toEqual({ announcer: '', start: '', messages: '', sponsors: [{ name: 'Shop', logo: null }] });
		store.data.set(BROADCAST_KEY, 'not json');
		expect(rememberedBroadcast(store)).toEqual(emptyBroadcast());
	});
});
