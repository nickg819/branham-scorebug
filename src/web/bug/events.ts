import type { TeamInfo } from '../../shared/types';
import { anim, must, quiet } from './anim';

// +1/+2 beside the score, not inside it: the count-up rewrites the score's text every frame.
// B rows are stacked, so there the float stays in its own row just left of the score; C floats above the score.
export function floatPoints(el: HTMLElement, pts: number, beside: boolean): void {
	const f = document.createElement('span');
	f.className = 'float';
	f.textContent = `+${pts}`;
	f.style.left = `${beside ? el.offsetLeft - 10 : el.offsetLeft + el.offsetWidth / 2}px`;
	f.style.top = `${beside ? el.offsetTop + (el.offsetHeight - 40) / 2 : el.offsetTop - 6}px`;
	el.parentElement?.appendChild(f);
	const x = beside ? '-100%' : '-50%';
	const rise = beside ? [6, 0, -4, -14] : [8, -14, -24, -50];
	quiet(f.animate([
		{ transform: `translate(${x}, ${rise[0]}px) scale(.6)`, opacity: 0, easing: 'ease-out' },
		{ transform: `translate(${x}, ${rise[1]}px) scale(1.1)`, opacity: 1, offset: 0.2 },
		{ transform: `translate(${x}, ${rise[2]}px)`, opacity: 1, offset: 0.7 },
		{ transform: `translate(${x}, ${rise[3]}px)`, opacity: 0 },
	], { duration: 1800, easing: 'linear' }).finished.then(() => f.remove()));
}

// +3 slab in the team colors: logo in a white ring, the points, the name
export function buildCallout(t: TeamInfo, logo: HTMLElement): HTMLElement {
	const c = document.createElement('div');
	c.className = 'callout';
	c.innerHTML = '<div class="shape"><span class="ring"></span><span class="big">+3</span><span class="who"></span></div>';
	const shape = must('.shape', c);
	shape.style.background = `linear-gradient(100deg, ${t.dark}, ${t.color} 60%)`;
	shape.style.boxShadow = `inset 0 -8px 0 ${t.accent}`;
	must('.ring', c).append(logo);
	must('.who', c).textContent = t.name;
	return c;
}

// wipe on, hold, wipe off, then remove; linear overall so the wipe-on and wipe-off each take wipeMs
export function wipeCallout(c: HTMLElement, ms: number, wipeMs: number): void {
	const k = wipeMs / ms;
	c.style.visibility = 'visible';
	quiet(c.animate([
		{ clipPath: 'inset(0 100% 0 0)', easing: 'ease-out' }, { clipPath: 'inset(0 0 0 0)', offset: k },
		{ clipPath: 'inset(0 0 0 0)', offset: 1 - k, easing: 'ease-in' }, { clipPath: 'inset(0 0 0 100%)' },
	], { duration: ms, easing: 'linear' }).finished.then(() => c.remove()));
}

// +3: 2400ms on screen, 360ms wipes
export function playCallout(c: HTMLElement): void {
	wipeCallout(c, 2400, 360);
	anim(must('.big', c), [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.2)', offset: 0.6 }, { transform: 'none', opacity: 1 }],
		{ duration: 500, delay: 200, easing: 'ease-out' });
}
