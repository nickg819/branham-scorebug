import { type Panel, fromOuter, seeded } from './snow';

// Still frost: over the logos, and gathered at the outer end of each panel. Drawn once, then reused.

const LOGO_PX = 240; // about three times the size on screen
const LOGO_SEED = 7;
const PANEL_SEED = 19;

function sheet(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
	const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
	const g = c.getContext('2d');
	if (!g) throw new Error('scorebug: no canvas for the winter theme');
	return [c, g];
}

function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number): void {
	g.fillStyle = `rgba(255,255,255,${alpha})`;
	g.beginPath();
	g.arc(x, y, r, 0, Math.PI * 2);
	g.fill();
}

// most logos sit on a white circle, so the ice is pale blue first and the white frost shows on that
function drawIce(g: CanvasRenderingContext2D, s: number): void {
	const c = s / 2;
	const ice = g.createRadialGradient(c, c * 1.15, s * 0.16, c, c, c);
	ice.addColorStop(0, 'rgba(150,196,232,0)');
	ice.addColorStop(0.55, 'rgba(150,196,232,.3)');
	ice.addColorStop(1, 'rgba(96,152,204,.85)');
	g.fillStyle = ice;
	g.fillRect(0, 0, s, s);
}

// white crystals thick at the rim and thin toward the middle
function drawCrystals(g: CanvasRenderingContext2D, s: number, rand: () => number): void {
	const c = s / 2;
	for (let i = 0; i < 700; i++) {
		const angle = rand() * Math.PI * 2;
		const out = c * (1 - rand() ** 2 * 0.42);
		dot(g, c + Math.cos(angle) * out, c + Math.sin(angle) * out, s * (0.003 + rand() * 0.01), 0.45 + rand() * 0.5);
	}
	for (let i = 0; i < 60; i++) dot(g, rand() * s, rand() * s, s * (0.005 + rand() * 0.008), 0.6 + rand() * 0.4);
}

// snow settled on top, with a lumpy lower edge and a soft blue shadow under it
function drawCap(g: CanvasRenderingContext2D, s: number, rand: () => number): void {
	const lumps = 9;
	g.save();
	g.shadowColor = 'rgba(40,84,132,.7)';
	g.shadowBlur = s * 0.03;
	g.shadowOffsetY = s * 0.014;
	g.fillStyle = '#fff';
	g.beginPath();
	for (let i = 0; i < lumps; i++) {
		const angle = -Math.PI / 2 + (i / (lumps - 1) - 0.5) * 1.9;
		const r = s * (0.05 + 0.045 * Math.cos((i / (lumps - 1) - 0.5) * Math.PI) + rand() * 0.015);
		const [x, y] = [s / 2 + Math.cos(angle) * s * 0.49, s / 2 + Math.sin(angle) * s * 0.49];
		g.moveTo(x + r, y);
		g.arc(x, y, r, 0, Math.PI * 2);
	}
	g.fill();
	g.restore();
}

function drawFrost(g: CanvasRenderingContext2D, s: number): void {
	const rand = seeded(LOGO_SEED);
	drawIce(g, s);
	drawCrystals(g, s, rand);
	drawCap(g, s, rand);
}

// the frost alone, for the initials circle
export function frostLayer(): string {
	const [c, g] = sheet(LOGO_PX, LOGO_PX);
	drawFrost(g, LOGO_PX);
	return c.toDataURL();
}

// the logo with frost on it and nothing outside its own shape
export function frostedLogo(img: HTMLImageElement): string {
	const k = LOGO_PX / Math.max(img.naturalWidth, img.naturalHeight);
	const [w, h] = [img.naturalWidth * k, img.naturalHeight * k];
	const [c, g] = sheet(LOGO_PX, LOGO_PX);
	g.drawImage(img, (LOGO_PX - w) / 2, (LOGO_PX - h) / 2, w, h);
	g.globalCompositeOperation = 'source-atop';
	drawFrost(g, LOGO_PX);
	return c.toDataURL();
}

// frost gathered in the panel's outer end, thickest at the bottom corner and gone before the name
export function frostedEnd(p: Panel, scale: number): HTMLCanvasElement {
	const [c, g] = sheet(p.w * scale, p.h * scale);
	const rand = seeded(PANEL_SEED);
	g.scale(scale, scale);
	const reach = Math.min(p.h * 2.2, p.w * 0.28) / p.w;
	const haze = g.createLinearGradient(fromOuter(p, 0), 0, fromOuter(p, reach), 0);
	haze.addColorStop(0, 'rgba(225,238,255,.34)');
	haze.addColorStop(1, 'rgba(225,238,255,0)');
	g.fillStyle = haze;
	g.fillRect(0, 0, p.w, p.h);
	for (let i = 0; i < 420; i++) {
		const d = rand() ** 2.4;
		const y = p.h * (1 - rand() ** (1 + d * 3) * (1 - d * 0.5));
		dot(g, fromOuter(p, d * reach), y, 0.4 + rand() * 1.1, (1 - d) * (0.25 + rand() * 0.6));
	}
	return c;
}
