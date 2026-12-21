import { GOAL_MS, WIPE_MS } from '../../../shared/constants';
import { accentText } from '../../../shared/contrast';
import type { TeamInfo } from '../../../shared/types';
import { BACK, all, anim, must } from '../anim';
import { wipeCallout } from '../events';

// GOAL slab in the team colors: logo in a white ring, GOAL one letter per cell, the team name
export function buildGoalCallout(t: TeamInfo, logo: HTMLElement): HTMLElement {
	const c = document.createElement('div');
	c.className = 'callout';
	c.style.setProperty('--tc', t.color);
	c.style.setProperty('--td', t.dark);
	c.style.setProperty('--ta', accentText(t));
	c.innerHTML = '<div class="shape"><i class="shine"></i><span class="ring"></span>'
		+ `<span class="words"><span class="big">${[...'GOAL'].map((ch) => `<b>${ch}</b>`).join('')}</span><span class="who"></span></span></div>`;
	must('.ring', c).append(logo);
	must('.who', c).textContent = t.name;
	return c;
}

// on screen GOAL_MS: the ring pops, GOAL drops in letter by letter, the name slides after, then one shine
export function playGoalCallout(c: HTMLElement): void {
	wipeCallout(c, GOAL_MS, WIPE_MS);
	anim(must('.ring', c), [{ transform: 'scale(0) rotate(-14deg)' }, { transform: 'scale(1.15) rotate(3deg)', offset: 0.7 }, { transform: 'none' }],
		{ duration: 520, delay: 120, easing: 'ease-out' });
	all('.big b', c).forEach((b, i) => anim(b, [{ transform: 'translateY(-45%) scale(.5)', opacity: 0 }, { transform: 'none', opacity: 1 }],
		{ duration: 420, delay: 200 + i * 70, easing: BACK }));
	anim(must('.who', c), [{ transform: 'translateX(-24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: 480 });
	anim(must('.shine', c), [{ transform: 'translateX(-120%)' }, { transform: 'translateX(320%)' }], { duration: 900, delay: 760, easing: 'ease-in-out' });
}
