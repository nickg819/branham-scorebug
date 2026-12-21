import type { Design } from '../../../shared/types';
import type { BugSpec } from '../base';
import { DESIGNS as BASKETBALL } from '../designs';

// entrance and exit are basketball's: baseball keeps the same class names for the parts that move
export interface BaseballDesignSpec extends BugSpec {
	lineHost: string; // takes .on while the line score is up
}

const B_SPEC: BaseballDesignSpec = {
	id: 'b', lineHost: '.b-linew', calloutHost: '.b-box', strip: '.b-info', noteBar: null,
	enter: BASKETBALL.b.enter, exit: BASKETBALL.b.exit,
};

const C_SPEC: BaseballDesignSpec = {
	id: 'c', lineHost: '.c-line', calloutHost: '.c-row', strip: null, noteBar: '.c-note',
	enter: BASKETBALL.c.enter, exit: BASKETBALL.c.exit,
};

export const BASEBALL_DESIGNS: Record<Design, BaseballDesignSpec> = { b: B_SPEC, c: C_SPEC };
