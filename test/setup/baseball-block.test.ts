import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { baseballBlock } from '../../src/setup/page/baseball-block';
import { setGameType, setMode } from '../../src/setup/page/baseball-rules';
import { addedRules, initialModel, setAddedRules } from '../../src/setup/page/model';
import { BB_DEFAULTS } from '../../src/shared/baseball/constants';
import type { BaseballRules } from '../../src/shared/baseball/types';
import { document, find, type FakeEl } from '../web/fake-dom';

beforeAll(() => vi.stubGlobal('document', document));
afterAll(() => vi.unstubAllGlobals());

// the block over a rules value held here, as the page holds it in the draft
function block(start: BaseballRules = { ...BB_DEFAULTS }) {
	let rules = start;
	const root = baseballBlock(() => rules, (r) => { rules = r; }) as unknown as FakeEl;
	const nums = root.all().filter((e) => e.className === 's-num');
	return {
		root, nums, rules: () => rules,
		select: find(root, (e) => e.tag === 'select'),
		presets: find(root, (e) => e.tag === 'button' && e.text() === 'Use CCS presets'),
	};
}

describe('the baseball rules block', () => {
	it('Game type loads that type\'s preset into the inputs', () => {
		const b = block(setMode(BB_DEFAULTS, 'softball'));
		b.select.value = 'playoff';
		b.select.fire('change');
		expect(b.rules()).toMatchObject({ mode: 'softball', gameType: 'playoff', tbInn: 10 });
		expect(b.nums.map((n) => n.value)).toEqual(['7', '10', '5', '15', '3', '10']);
	});

	it('Use CCS presets puts the preset back in the inputs and keeps the game type', () => {
		const b = block();
		b.nums[1].value = '4';
		b.nums[1].fire('input');
		expect(b.rules().rr1Runs).toBe(4);
		b.presets.fire('click');
		expect(b.rules()).toMatchObject({ mode: 'baseball', gameType: 'regular', rr1Runs: 10 });
		expect(b.nums.map((n) => n.value)).toEqual(['7', '10', '5', '0', '3', '0', '110']);
		expect(b.select.value).toBe('regular');
	});

	it('Use CCS presets after Playoff keeps Playoff', () => {
		const b = block(setGameType(setMode(BB_DEFAULTS, 'softball'), 'playoff'));
		b.nums[5].value = '0';
		b.nums[5].fire('input');
		b.presets.fire('click');
		expect(b.rules()).toMatchObject({ gameType: 'playoff', tbInn: 10 });
		expect(b.select.value).toBe('playoff');
	});
});

describe('switching sport', () => {
	it('keeps the baseball mode and rules while another sport is picked and when baseball comes back', () => {
		const m = initialModel();
		m.game.sport = 'baseball';
		setAddedRules(m.game, 'baseball', setMode(addedRules(m.game, 'baseball') as BaseballRules, 'softball'));
		m.game.sport = 'volleyball';
		m.game.sport = 'basketball';
		m.game.sport = 'baseball';
		expect(addedRules(m.game, 'baseball')).toMatchObject({ mode: 'softball', pitchLimit: 0, rr2Runs: 15 });
	});
});
