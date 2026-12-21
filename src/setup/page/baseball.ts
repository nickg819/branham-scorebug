import { ADDED } from '../../shared/added-sports';
import { h } from '../../web/control/dom';
import { needs, type SportSetup } from './sport-setup';

// replaced when the sport is built; not offered on the page until ready is true
export const baseballSetup: SportSetup<'baseball'> = {
	id: 'baseball',
	label: 'Baseball',
	ready: false,
	hint: needs('Baseball and softball need'),
	modes: [],
	modeOf: () => '',
	fresh: () => ({}),
	setMode: (r) => r,
	setLevel: (r) => r,
	rulesHint: '',
	block: () => h('div', 's-rules'),
	sample: (rules, teams, design) => ADDED.baseball.fresh(rules, teams, design),
	buttons: [],
	keys: [],
};
