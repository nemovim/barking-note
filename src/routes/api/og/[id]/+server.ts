import type { RequestHandler } from './$types';
import { makePreview } from '#lib/nemomark.ts';
import { shibaMarkSvg } from '#lib/shibaArt.ts';
import { withDb } from '#lib/server/db/index.ts';
import { getThreadView } from '#lib/server/threads.ts';

function escXml(str: string): string {
	return str
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
	const chars = Array.from(text);
	const lines: string[] = [];
	let cursor = 0;
	while (cursor < chars.length && lines.length < maxLines) {
		lines.push(chars.slice(cursor, cursor + maxChars).join(''));
		cursor += maxChars;
	}
	if (cursor < chars.length && lines.length > 0) {
		lines[lines.length - 1] = lines[lines.length - 1].slice(0, -1) + '…';
	}
	return lines;
}

export const GET: RequestHandler = async ({ params }) => {
	const view = await withDb((db) => getThreadView(db, params.id));
	if (!view) {
		return new Response('Not found', { status: 404 });
	}

	const mainText = makePreview(view.main.content, 150);
	const mainLines = wrapLines(mainText, 24, 3);
	const parentText = view.parent ? makePreview(view.parent.content, 44) : '';
	const author = view.main.authorNickname ?? 'barking-note';
	const depthLabel = `#${view.main.depth}`;
	const replyLabel =
		view.main.childCount > 0
			? `↳ ${view.main.childCount}${view.main.subtreeCount > view.main.childCount ? ` +${view.main.subtreeCount - view.main.childCount}` : ''}`
			: '';

	const linesSvg = mainLines
		.map(
			(line, idx) =>
				`<text x="128" y="${312 + idx * 62}" fill="#2c2623" font-size="44" font-weight="600" font-family="Pretendard, Apple SD Gothic Neo, Noto Sans KR, sans-serif">${escXml(line)}</text>`
		)
		.join('');

	const parentSvg = parentText
		? `<rect x="86" y="138" width="1028" height="62" rx="16" fill="#f2efe9" />
		   <text x="116" y="178" fill="#665c55" font-size="24" font-family="Pretendard, Apple SD Gothic Neo, Noto Sans KR, sans-serif">${escXml(parentText)}</text>`
		: '';

	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
	<rect width="1200" height="630" fill="#f8f6f2" />
	<!-- Mini Shiba mark -->
	<g transform="translate(86, 52) scale(0.95)">
		${shibaMarkSvg()}
	</g>
	<text x="160" y="92" fill="#2c2623" font-size="26" font-weight="700" font-family="Pretendard, sans-serif">barking-note</text>
	<rect x="1010" y="60" width="104" height="44" rx="22" fill="#fef3c7" stroke="#2c2623" stroke-width="2" />
	<text x="1062" y="90" text-anchor="middle" fill="#2c2623" font-size="22" font-weight="700" font-family="ui-monospace, Menlo, monospace">${escXml(depthLabel)}</text>
	${parentSvg}
	<!-- Main editorial card -->
	<rect x="86" y="222" width="1028" height="320" rx="24" fill="#ffffff" stroke="#2c2623" stroke-width="2.5" />
	${linesSvg}
	<text x="128" y="502" fill="#665c55" font-size="24" font-weight="600" font-family="Pretendard, Apple SD Gothic Neo, Noto Sans KR, sans-serif">${escXml(author)}</text>
	<text x="1072" y="502" text-anchor="end" fill="#d98236" font-size="24" font-weight="700" font-family="Pretendard, sans-serif">${escXml(replyLabel)}</text>
</svg>`;

	return new Response(svg, {
		headers: {
			'Content-Type': 'image/svg+xml; charset=utf-8',
			'Cache-Control': 'public, max-age=300'
		}
	});
};
