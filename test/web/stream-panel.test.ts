import { beforeEach, describe, expect, it, vi } from 'vitest';
import { broadcastId, streamPanel } from '../../src/web/control/stream';
import { document as fakeDocument, find, type FakeEl } from './fake-dom';

const EMBED = 'https://vcloud.hudl.com/broadcast/embed/1234567';
const FAN = `https://fan.hudl.com/usa/ca/town/organization/1/a-school/watch?b=${encodeURIComponent(btoa('Broadcast1234567'))}`;

describe('broadcastId', () => {
	it.each([
		['the embed link', EMBED],
		['the whole embed code', `<iframe width="640" src="${EMBED}?autoplay=0" allowfullscreen></iframe>`],
		['the Share link', FAN],
		['a Share link with more after it', `${FAN}&ot=TEAM`],
	])('reads %s', (_, text) => { expect(broadcastId(text)).toBe('1234567'); });
	it.each([
		['nothing', ''],
		['the school page', 'https://fan.hudl.com/usa/ca/town/organization/1/a-school'],
		['a highlight', `https://fan.hudl.com/a/watch?b=${btoa('HighlightReel1')}`],
		['a link cut short', 'https://fan.hudl.com/a/watch?b=%E0%A4%A'],
		['another site', 'https://example.com/broadcast/embed/1234567'],
	])('refuses %s', (_, text) => { expect(broadcastId(text)).toBeNull(); });
});

describe('the Stream check card', () => {
	const store = new Map<string, string>();
	beforeEach(() => {
		store.clear();
		vi.stubGlobal('document', fakeDocument);
		vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
	});
	const make = () => {
		const root = streamPanel().root as unknown as FakeEl;
		const link = find(root, (e) => e.tag === 'input');
		const toggle = find(root, (e) => e.tag === 'button');
		return { root, link, toggle, frames: () => root.querySelectorAll('iframe') as unknown as { src: string }[], paste: (t: string) => { link.value = t; link.fire('input'); } };
	};

	it('loads nothing from Hudl until Show stream is clicked, then plays muted', () => {
		const c = make();
		expect(c.toggle.disabled).toBe(true);
		c.paste(FAN);
		expect(c.toggle.disabled).toBe(false);
		expect(c.frames()).toHaveLength(0);
		c.toggle.fire('click');
		expect(c.frames().map((f) => f.src)).toEqual([`${EMBED}?autoplay=1&muted=1`]);
	});
	it('takes the player out when hidden', () => {
		const c = make();
		c.paste(EMBED);
		c.toggle.fire('click');
		c.toggle.fire('click');
		expect(c.frames()).toHaveLength(0);
	});
	it('keeps the link for the next time, but starts off', () => {
		make().paste(FAN);
		const next = make();
		expect(next.link.value).toBe(EMBED);
		expect(next.toggle.disabled).toBe(false);
		expect(next.frames()).toHaveLength(0);
	});
	it('stops when the link changes, until Show stream or Enter plays the new one', () => {
		const c = make();
		c.paste(EMBED);
		c.toggle.fire('click');
		c.paste(`${EMBED}?autoplay=0`); // the same broadcast keeps playing
		expect(c.frames()).toHaveLength(1);
		c.paste(EMBED.replace('1234567', '7654321'));
		expect(c.frames()).toHaveLength(0);
		c.link.fire('keydown', { key: 'Enter' });
		expect(c.frames()[0].src).toContain('/7654321?');
	});
	it('says so when the link is not a broadcast, and keeps the last good one', () => {
		const c = make();
		c.paste(EMBED);
		c.paste('https://fan.hudl.com/a-school');
		expect(c.toggle.disabled).toBe(true);
		expect(c.root.text()).toContain('not a Hudl broadcast link');
		expect(make().link.value).toBe(EMBED);
	});
	it('still works in a browser that blocks storage', () => {
		vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
		const c = make();
		c.paste(EMBED);
		c.toggle.fire('click');
		expect(c.frames()).toHaveLength(1);
	});
});
