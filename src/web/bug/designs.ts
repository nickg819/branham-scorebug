import type { Design } from '../../shared/types';
import { BACK, all, anim, must } from './anim';
import type { Side } from './sides';

export interface DesignSpec {
	id: Design;
	perLong: boolean;
	nameMin: number; // fitText floor; B goes lower to make room for its bonus box
	calloutHost: string;
	strip: string;
	floatBeside: boolean;
	eventCell: string | null;
	noteBar: string | null;
	bonusSel(side: Side): string;
	enter(root: HTMLElement): void;
	exit(root: HTMLElement): Animation;
}

// C plates unfold outward from behind the clock block; extra room top and bottom keeps logos, tabs and pips visible
const C_REVEAL: Record<'left' | 'right', Keyframe[]> = {
	left: [{ clipPath: 'inset(-80px 0 -40px 100%)', transform: 'translateX(60px)' }, { clipPath: 'inset(-80px 0 -40px 0)', transform: 'none' }],
	right: [{ clipPath: 'inset(-80px 100% -40px 0)', transform: 'translateX(-60px)' }, { clipPath: 'inset(-80px 0 -40px 0)', transform: 'none' }],
};
const C_PLATES = ['left', 'right'] as const;

const B_SPEC: DesignSpec = {
	id: 'b', perLong: false, nameMin: 18, calloutHost: '.b-box', strip: '.b-info', floatBeside: true, eventCell: null, noteBar: null,
	bonusSel: (side) => `.b-row.${side} .bonus-b`,
	enter(root) {
		anim(must('.b-box', root), [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 -200px 0 0)' }], { duration: 560 });
		anim(must('.b-side', root), [{ transform: 'translateY(-105%)' }, { transform: 'none' }], { duration: 420, delay: 380, easing: BACK });
		all('.b-row .mid', root).forEach((m, i) => anim(m, [{ transform: 'translateX(-30px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
			{ duration: 380, delay: 200 + i * 100 }));
	},
	exit(root) {
		return must('.b-box', root).animate([{ clipPath: 'inset(0 -200px 0 0)' }, { clipPath: 'inset(0 100% 0 0)' }],
			{ duration: 340, easing: 'ease-in', fill: 'forwards' });
	},
};

const C_SPEC: DesignSpec = {
	id: 'c', perLong: true, nameMin: 24, calloutHost: '.c-row', strip: '.c-banner', floatBeside: false, eventCell: '.c-event', noteBar: '.c-note',
	bonusSel: (side) => `.c-slot.${side} .c-tab`,
	enter(root) {
		anim(must('.c-center', root), [{ transform: 'translateY(130%)' }, { transform: 'none' }], { duration: 460, easing: BACK });
		C_PLATES.forEach((side) => anim(must(`.c-slot.${side}`, root), C_REVEAL[side], { duration: 520, delay: 260 }));
	},
	exit(root) {
		const out: KeyframeAnimationOptions = { duration: 320, easing: 'ease-in', fill: 'forwards' };
		C_PLATES.forEach((side) => must(`.c-slot.${side}`, root).animate([...C_REVEAL[side]].reverse(), out));
		return must('.c-center', root).animate([{ transform: 'none' }, { transform: 'translateY(130%)' }], { ...out, delay: 180 });
	},
};

export const DESIGNS: Record<Design, DesignSpec> = { b: B_SPEC, c: C_SPEC };
