import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { MAX_NICKNAME_LENGTH } from '#lib/constants.ts';
import { getAuthorRank, getOrCreateAuthor, updateAuthorNickname } from '#lib/server/authors.ts';
import { withDb } from '#lib/server/db/index.ts';

export const GET: RequestHandler = async ({ cookies, url }) => {
	const isHttps = url.protocol === 'https:';
	const result = await withDb(async (db, d1) => {
		const author = await getOrCreateAuthor(db, cookies, isHttps, d1);
		const rank = await getAuthorRank(db, author);
		return { author: { ...author, rank } };
	});

	return json(result, {
		headers: { 'Cache-Control': 'no-store' }
	});
};

export const PATCH: RequestHandler = async ({ request, cookies, url }) => {
	let body: { nickname?: unknown };
	try {
		body = await request.json();
	} catch {
		return json({ error: '잘못된 JSON 요청입니다.' }, { status: 400 });
	}

	const rawNickname = typeof body.nickname === 'string' ? body.nickname : '';
	const isHttps = url.protocol === 'https:';

	try {
		const result = await withDb(async (db) => {
			const author = await getOrCreateAuthor(db, cookies, isHttps);
			const updated = await updateAuthorNickname(db, author.id, rawNickname);
			const rank = await getAuthorRank(db, updated);
			return { author: { ...updated, rank } };
		});
		return json(result);
	} catch (err) {
		const message = err instanceof Error ? err.message : 'UNKNOWN';
		if (message === 'NICKNAME_EMPTY') {
			return json({ error: '닉네임을 입력해 주세요.' }, { status: 400 });
		}
		if (message === 'NICKNAME_TOO_LONG') {
			return json({ error: `닉네임은 최대 ${MAX_NICKNAME_LENGTH}자입니다.` }, { status: 400 });
		}
		throw err;
	}
};
