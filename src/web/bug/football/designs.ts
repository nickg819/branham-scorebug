import type { Design } from '../../../shared/types';
import { all, anim, must } from '../anim';
import type { BugSpec } from '../base';
import { DESIGNS as BASKETBALL } from '../designs';

// entrance and exit are basketball's, plus the down bar (B) or the down cell (C)
export interface FootballDesignSpec extends BugSpec {
	clock: string; // the clock cell; takes .brk for labels and .rc-on for the running clock line
	hero: string; // the down bar or down cell
	spotPrefix: string;
	kickSpot: boolean; // the spot shows on a free kick or safety kick too; it is always the kicking team's 20
}

const B_SPEC: FootballDesignSpec = {
	id: 'b', clock: '.b-side', hero: '.b-down', spotPrefix: 'BALL ON ', kickSpot: true, calloutHost: '.b-box', strip: '.b-info', noteBar: null,
	enter(root) {
		BASKETBALL.b.enter(root);
		// the down bar's text follows the two team rows
		all('.b-down .dd, .b-down .spot', root).forEach((el, i) => anim(el, [{ transform: 'translateX(-30px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
			{ duration: 380, delay: 400 + i * 100 }));
	},
	exit: BASKETBALL.b.exit,
};

const C_SPEC: FootballDesignSpec = {
	id: 'c', clock: '.c-center', hero: '.c-down', spotPrefix: '', kickSpot: false, calloutHost: '.c-row', strip: null, noteBar: '.c-note',
	enter(root) {
		BASKETBALL.c.enter(root);
		// ends wherever the state puts it: a hidden cell stays down
		all('.c-down .body, .c-down .ev', root).forEach((el) => anim(el, [{ transform: 'translateY(101%)', offset: 0 }], { duration: 420, delay: 700 }));
	},
	exit(root) {
		must('.c-down', root).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
		return BASKETBALL.c.exit(root);
	},
};

export const FOOTBALL_DESIGNS: Record<Design, FootballDesignSpec> = { b: B_SPEC, c: C_SPEC };
