import { makePreview } from './nemomark.ts';
import {
	DOG_HEAD,
	MARK_CREAM,
	MARK_DOTS,
	MARK_FUR,
	MARK_INK,
	MARK_LINES,
	MARK_SCALE,
	MARK_STROKE,
	MARK_X,
	MARK_Y
} from './shibaArt.ts';
import type { ThreadDTO } from './types.ts';

function roundRect(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	r: number
) {
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, r);
}

function wrapText(
	ctx: CanvasRenderingContext2D,
	text: string,
	maxWidth: number,
	maxLines: number
): string[] {
	const chars = Array.from(text);
	const lines: string[] = [];
	let current = '';

	for (const ch of chars) {
		if (ch === '\n') {
			lines.push(current);
			current = '';
			if (lines.length >= maxLines) break;
			continue;
		}
		const test = current + ch;
		if (ctx.measureText(test).width > maxWidth && current.length > 0) {
			lines.push(current);
			current = ch;
			if (lines.length >= maxLines) break;
		} else {
			current = test;
		}
	}
	if (lines.length < maxLines && current) lines.push(current);
	return lines;
}

function drawShiba(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
	const s = size / 64;
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(s, s);
	ctx.translate(MARK_X, MARK_Y);
	ctx.scale(MARK_SCALE, MARK_SCALE);

	ctx.fillStyle = MARK_CREAM;
	ctx.fill(new Path2D(DOG_HEAD.base));
	ctx.fillStyle = MARK_FUR;
	ctx.fill(new Path2D(DOG_HEAD.cap));

	ctx.strokeStyle = MARK_INK;
	ctx.lineWidth = MARK_STROKE;
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	for (const d of MARK_LINES) ctx.stroke(new Path2D(d));

	ctx.fillStyle = MARK_INK;
	for (const [cx, cy, rx, ry] of MARK_DOTS) {
		ctx.beginPath();
		ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
		ctx.fill();
	}

	ctx.restore();
}

export async function createStoryCardBlob(input: {
	main: ThreadDTO;
	parent: ThreadDTO | null;
	grandparent: ThreadDTO | null;
}): Promise<Blob | null> {
	const W = 1080;
	const H = 1350;
	const canvas = document.createElement('canvas');
	canvas.width = W;
	canvas.height = H;
	const ctx = canvas.getContext('2d');
	if (!ctx) return null;

	// Background
	ctx.fillStyle = '#f8f6f2';
	ctx.fillRect(0, 0, W, H);

	const fontFamily =
		"'Pretendard Variable', 'Pretendard', -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";

	// Top brand row
	drawShiba(ctx, 84, 110, 74);
	ctx.fillStyle = '#2c2623';
	ctx.font = `700 34px ${fontFamily}`;
	ctx.textBaseline = 'middle';
	ctx.fillText('barking-note', 176, 148);

	// Depth stamp pill
	const stampText = `#${input.main.depth}`;
	ctx.font = `700 30px ui-monospace, SFMono-Regular, Menlo, monospace`;
	const stampW = Math.max(112, ctx.measureText(stampText).width + 52);
	roundRect(ctx, W - 84 - stampW, 118, stampW, 60, 30);
	ctx.fillStyle = '#fef3c7';
	ctx.fill();
	ctx.strokeStyle = '#2c2623';
	ctx.lineWidth = 3;
	ctx.stroke();
	ctx.fillStyle = '#2c2623';
	ctx.textAlign = 'center';
	ctx.fillText(stampText, W - 84 - stampW / 2, 149);
	ctx.textAlign = 'left';

	let cursorY = 270;

	// Ancestors
	const chain = [input.grandparent, input.parent].filter((x): x is ThreadDTO => x !== null);
	for (let i = 0; i < chain.length; i++) {
		const item = chain[i];
		const isGrand = chain.length === 2 && i === 0;
		const preview = makePreview(item.content, 60);
		ctx.font = `500 ${isGrand ? 28 : 32}px ${fontFamily}`;
		const lines = wrapText(ctx, preview, W - 240, 2);
		const boxH = lines.length * 46 + 64;

		roundRect(ctx, 84, cursorY, W - 168, boxH, 24);
		ctx.fillStyle = isGrand ? '#f2efe9' : '#ede8df';
		ctx.fill();

		ctx.fillStyle = isGrand ? '#8a7e74' : '#5e534a';
		lines.forEach((line, idx) => {
			ctx.fillText(line, 120, cursorY + 52 + idx * 46);
		});

		// Subtle vertical connector
		ctx.strokeStyle = '#d8cfc3';
		ctx.lineWidth = 3;
		ctx.beginPath();
		ctx.moveTo(140, cursorY + boxH + 10);
		ctx.lineTo(140, cursorY + boxH + 34);
		ctx.stroke();

		cursorY += boxH + 44;
	}

	// Main card
	const mainText = makePreview(input.main.content, 160);
	ctx.font = `600 50px ${fontFamily}`;
	const mainLines = wrapText(ctx, mainText, W - 268, 6);
	const mainH = Math.max(380, mainLines.length * 74 + 210);
	const mainY = Math.max(cursorY + 12, Math.min(H - mainH - 170, (H - mainH) / 2 + 40));

	// Soft drop shadow
	ctx.save();
	ctx.shadowColor = 'rgba(44, 38, 35, 0.08)';
	ctx.shadowBlur = 32;
	ctx.shadowOffsetY = 12;
	roundRect(ctx, 84, mainY, W - 168, mainH, 34);
	ctx.fillStyle = '#ffffff';
	ctx.fill();
	ctx.restore();

	roundRect(ctx, 84, mainY, W - 168, mainH, 34);
	ctx.strokeStyle = '#2c2623';
	ctx.lineWidth = 3.5;
	ctx.stroke();

	ctx.fillStyle = '#2c2623';
	ctx.font = `600 50px ${fontFamily}`;
	mainLines.forEach((line, idx) => {
		ctx.fillText(line, 134, mainY + 112 + idx * 74);
	});

	// Footer inside main card
	const author = input.main.authorNickname ?? '시바견';
	ctx.fillStyle = '#665c55';
	ctx.font = `600 29px ${fontFamily}`;
	ctx.fillText(author, 134, mainY + mainH - 64);

	if (input.main.childCount > 0) {
		const extra = Math.max(0, input.main.subtreeCount - input.main.childCount);
		const label = `↳ ${input.main.childCount}${extra > 0 ? ` +${extra}` : ''}`;
		ctx.fillStyle = '#d98236';
		ctx.textAlign = 'right';
		ctx.font = `700 30px ${fontFamily}`;
		ctx.fillText(label, W - 134, mainY + mainH - 64);
		ctx.textAlign = 'left';
	}

	// Bottom quiet URL line
	ctx.fillStyle = '#9c928a';
	ctx.font = `500 25px ui-monospace, SFMono-Regular, Menlo, monospace`;
	ctx.textAlign = 'center';
	ctx.fillText(window.location.host, W / 2, H - 86);

	return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
}
