import { ADDED } from '../../shared/added-sports';
import { FB_CIF } from '../../shared/football/constants';
import { h } from '../../web/control/dom';
import { needs, type SportSetup } from './sport-setup';

// replaced when the sport is built; not offered on the page until ready is true
export const footballSetup: SportSetup<'football'> = {
	id: 'football',
	label: 'Football',
	ready: false,
	hint: needs('Football and flag football need'),
	modes: [],
	modeOf: () => '',
	fresh: () => FB_CIF.football,
	setMode: (r) => r,
	setLevel: (r) => r,
	rulesHint: '',
	block: () => h('div', 's-rules'),
	sample: (rules, teams, design) => ADDED.football.fresh(rules, teams, design),
	buttons: [],
	keys: [],
};
