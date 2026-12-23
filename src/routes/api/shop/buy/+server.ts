import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getOrCreateAuthor } from '#lib/server/authors.ts';
import { withDb } from '#lib/server/db/index.ts';
import { buyItem } from '#lib/server/shop.ts';

export const POST: RequestHandler = async ({ request, cookies, url }) => {
	let body: { itemId?: unknown };
	try {
		body = await request.json();
	} catch {
		return json({ error: '잘못된 JSON 요청입니다.' }, { status: 400 });
	}

	const itemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';
	if (!itemId) {
		return json({ error: '아이템 ID가 필요합니다.' }, { status: 400 });
	}

	const isHttps = url.protocol === 'https:';
	try {
		const result = await withDb(async (db, d1) => {
			const author = await getOrCreateAuthor(db, cookies, isHttps);
			return await buyItem(db, d1, author.id, itemId);
		});
		return json(result);
	} catch (err) {
		const msg = err instanceof Error ? err.message : 'UNKNOWN';
		if (msg === 'ITEM_NOT_FOUND') return json({ error: '존재하지 않는 아이템입니다.' }, { status: 404 });
		if (msg === 'GACHA_ONLY') return json({ error: '뽑기로만 얻을 수 있어요.' }, { status: 400 });
		if (msg === 'ALREADY_OWNED') return json({ error: '이미 보유 중입니다.' }, { status: 409 });
		if (msg === 'INSUFFICIENT_BALANCE') return json({ error: '개껌이 부족해요.' }, { status: 409 });
		throw err;
	}
};
