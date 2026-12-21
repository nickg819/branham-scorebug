import type { Design } from '../../../shared/types';
import { DESIGNS as BASKETBALL } from '../designs';

// entrance and exit are basketball's: soccer keeps the same class names for the parts that move
export interface SoccerDesignSpec {
	id: Design;
	clock: string; // the clock cell; takes .brk for break labels
	calloutHost: string;
	strip: string | null;
	noteBar: string | null;
	enter(root: HTMLElement): void;
	exit(root: HTMLElement): Animation;
}

const B_SPEC: SoccerDesignSpec = {
	id: 'b', clock: '.b-side', calloutHost: '.b-box', strip: '.b-info', noteBar: null,
	enter: BASKETBALL.b.enter, exit: BASKETBALL.b.exit,
};

const C_SPEC: SoccerDesignSpec = {
	id: 'c', clock: '.c-center', calloutHost: '.c-row', strip: null, noteBar: '.c-note',
	enter: BASKETBALL.c.enter, exit: BASKETBALL.c.exit,
};

export const SOCCER_DESIGNS: Record<Design, SoccerDesignSpec> = { b: B_SPEC, c: C_SPEC };
