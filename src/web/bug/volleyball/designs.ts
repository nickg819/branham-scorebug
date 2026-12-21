import type { Design, Team } from '../../../shared/types';
import type { BugSpec } from '../base';
import { DESIGNS as BASKETBALL } from '../designs';

// entrance and exit are basketball's: volleyball keeps the same class names for the parts that move
export interface VolleyballDesignSpec extends BugSpec {
	center: string; // the set cells, label and countdown
	eventCell: string | null; // C's TIMEOUT cell
	tag(team: Team): string; // SET POINT or MATCH POINT
}

const B_SPEC: VolleyballDesignSpec = {
	id: 'b', center: '.b-side', calloutHost: '.b-box', strip: '.b-info', noteBar: null, eventCell: null,
	tag: (team) => `.b-tag[data-tag="${team}"]`,
	enter: BASKETBALL.b.enter, exit: BASKETBALL.b.exit,
};

const C_SPEC: VolleyballDesignSpec = {
	id: 'c', center: '.c-center', calloutHost: '.c-row', strip: null, noteBar: '.c-note', eventCell: '.c-event',
	tag: (team) => `[data-team="${team}"] .c-tab`,
	enter: BASKETBALL.c.enter, exit: BASKETBALL.c.exit,
};

export const VOLLEYBALL_DESIGNS: Record<Design, VolleyballDesignSpec> = { b: B_SPEC, c: C_SPEC };
