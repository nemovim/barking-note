/** Hand-scribbled Shiba artwork shared by the animated character, icon, and share images. */

export type ShibaBody = 'dog' | 'potato';

/** Head outline is drawn as two loose strokes over slightly misregistered color fills. */
export const DOG_HEAD = {
	base: 'M38 44C36 60 36 78 52 85C70 91 98 88 103 72C107 56 104 42 97 36C80 29 52 31 38 44Z',
	cap: 'M34 57C35 46 34 36 37 27L58 33L82 31L95 26L101 38C107 42 107 50 104 56C94 60 87 47 79 46C70 44 64 47 58 47C50 49 43 60 34 57Z',
	face: 'M37 44C35 60 36 78 52 85C70 91 98 88 103 72C107 56 104 43 98 38',
	ears: 'M39 46L38 29Q40 25 44 27L57 34C66 31 76 31 84 32L92 26Q96 25 97 29L99 40'
} as const;

export const POTATO = {
	base: 'M27 50C17 70 17 98 28 113C42 126 82 126 93 112C103 96 101 66 90 49C76 36 42 36 27 50Z',
	cap: 'M20 72C20 58 26 50 30 44L31 32L50 39L72 38L87 31L90 47C97 56 100 66 100 73C88 75 82 60 74 58C64 55 56 56 47 58C38 62 32 76 20 72Z',
	outline: 'M31 46C17 66 16 98 28 113C42 126 82 127 93 112C103 96 102 66 90 49',
	ears: 'M32 48L31 34Q33 30 37 32L49 39C57 37 64 37 72 38L83 32Q87 30 88 34L89 51'
} as const;

/** Static mark: the four-legged Shiba's head. Drawn in a 64×64 box after applying `MARK_SCALE`/`MARK_X`/`MARK_Y`. */
export const MARK_SCALE = 0.84;
export const MARK_X = -27;
export const MARK_Y = -15.5;
export const MARK_FUR = '#e08d3f';
export const MARK_CREAM = '#fff8eb';
export const MARK_INK = '#2b2623';
export const MARK_STROKE = 4;
export const MARK_LINES = [
	DOG_HEAD.face,
	DOG_HEAD.ears,
	'M46 53L55 56M86 57.5L95 53',
	'M64 82L70 75L77 81'
] as const;
/** Eyes, then nose: [cx, cy, rx, ry]. */
export const MARK_DOTS = [
	[51, 62, 3.3, 3.6],
	[90, 63.5, 3.3, 3.6],
	[69, 68.5, 4, 2.9]
] as const;

/** The mark as SVG markup, for places that build SVG strings. */
export function shibaMarkSvg(): string {
	return `<g transform="translate(${MARK_X} ${MARK_Y}) scale(${MARK_SCALE})" fill="none"><path d="${DOG_HEAD.base}" fill="${MARK_CREAM}"/><path d="${DOG_HEAD.cap}" fill="${MARK_FUR}"/><path d="${MARK_LINES.join('')}" stroke="${MARK_INK}" stroke-width="${MARK_STROKE}" stroke-linecap="round" stroke-linejoin="round"/>${MARK_DOTS.map(([cx, cy, rx, ry]) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${MARK_INK}"/>`).join('')}</g>`;
}

/** Slightly displaced copy of a path; flipping between the two makes the line look redrawn. */
export function wobble(d: string): string {
	let n = 7;
	return d.replace(/-?\d+(\.\d+)?/g, (v) => {
		n = (n * 73 + 41) % 97;
		return (Number(v) + (n / 97 - 0.5) * 1.5).toFixed(1);
	});
}
