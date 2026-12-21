type RGB = [number, number, number];

export function toRgb(hex: string): RGB {
	return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
}

export const linear = (v: number): number => {
	const c = v / 255;
	return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

function luminance(hex: string): number {
	const [r, g, b] = toRgb(hex).map(linear);
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

// Plates are dark enough for white text, so an accent darker than its plate is lost on it: white instead.
export const accentText = (t: { accent: string; color: string }): string =>
	(luminance(t.accent) > luminance(t.color) ? t.accent : '#ffffff');
