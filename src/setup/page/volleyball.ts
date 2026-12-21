import { ADDED } from '../../shared/added-sports';
import { VB_NFHS } from '../../shared/volleyball/constants';
import { h } from '../../web/control/dom';
import { needs, type SportSetup } from './sport-setup';

// replaced when the sport is built; not offered on the page until ready is true
export const volleyballSetup: SportSetup<'volleyball'> = {
	id: 'volleyball',
	label: 'Volleyball',
	ready: false,
	hint: needs('Volleyball needs'),
	modes: [],
	modeOf: () => '',
	fresh: () => ({ ...VB_NFHS }),
	setMode: (r) => r,
	setLevel: (r) => r,
	rulesHint: '',
	block: () => h('div', 's-rules'),
	sample: (rules, teams, design) => ADDED.volleyball.fresh(rules, teams, design),
	buttons: [],
	keys: [],
};
