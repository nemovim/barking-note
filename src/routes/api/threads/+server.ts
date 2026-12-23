import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { MAX_CONTENT_LENGTH } from '#lib/constants.ts';
import { getOrCreateAuthor, AUTHOR_COOKIE_NAME } from '#lib/server/authors.ts';
import { withDb } from '#lib/server/db/index.ts';
import { checkRateLimit } from '#lib/server/rateLimit.ts';
import { invalidateStatsCache } from '#lib/server/stats.ts';
import { createThread } from '#lib/server/threads.ts';

function safeClientAddress(getClientAddress: () => string): string | null {
	try {
		return getClientAddress();
	} catch {
		return null;
	}
}

export const POST: RequestHandler = async ({ request, cookies, url, getClientAddress }) => {
	const ip = request.headers.get('cf-connecting-ip') ?? safeClientAddress(getClientAddress);
	const tokenPrefix = cookies.get(AUTHOR_COOKIE_NAME)?.slice(0, 12) ?? '';
	const limitKey = ip ? `ip:${ip}` : `tok:${tokenPrefix || 'anon'}`;
	const rate = checkRateLimit(limitKey);
	if (!rate.allowed) {
		return json(
			{ error: '천천히 짖어 주세요!' },
			{ status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
		);
	}

	let body: { parentId?: unknown; content?: unknown };
	try {
		body = await request.json();
	} catch {
		return json({ error: '잘못된 JSON 요청입니다.' }, { status: 400 });
	}

	const parentId = typeof body.parentId === 'string' ? body.parentId : '';
	const content = typeof body.content === 'string' ? body.content : '';
	const isHttps = url.protocol === 'https:';

	try {
		const created = await withDb(async (db, d1) => {
			const author = await getOrCreateAuthor(db, cookies, isHttps, d1);
			return await createThread(db, d1, {
				parentId,
				content,
				authorId: author.id,
				authorNickname: author.nickname,
				authorStyle: author.shibaStyle
			});
		});
		invalidateStatsCache();
		return json({ thread: created }, { status: 201 });
	} catch (err) {
		const message = err instanceof Error ? err.message : 'UNKNOWN';
		if (message === 'CONTENT_EMPTY') {
			return json({ error: '내용을 입력해 주세요.' }, { status: 400 });
		}
		if (message === 'CONTENT_TOO_LONG') {
			return json({ error: `내용이 너무 깁니다. (최대 ${MAX_CONTENT_LENGTH}자)` }, { status: 400 });
		}
		if (message === 'PARENT_NOT_FOUND') {
			return json({ error: '부모 메모를 찾을 수 없습니다.' }, { status: 404 });
		}
		throw err;
	}
};
