import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getOrCreateAuthor } from '#lib/server/authors.ts';
import { withDb } from '#lib/server/db/index.ts';
import { equipStyle } from '#lib/server/shop.ts';
import type { ShibaStyle } from '#lib/types.ts';

export const PATCH: RequestHandler = async ({ request, cookies, url }) => {
	let body: Partial<ShibaStyle>;
	try {
		body = (await request.json()) as Partial<ShibaStyle>;
	} catch {
		return json({ error: '잘못된 JSON 요청입니다.' }, { status: 400 });
	}

	const isHttps = url.protocol === 'https:';
	try {
		const shibaStyle = await withDb(async (db) => {
			const author = await getOrCreateAuthor(db, cookies, isHttps);
			return await equipStyle(db, author.id, body);
		});
		return json({ shibaStyle });
	} catch (err) {
		const msg = err instanceof Error ? err.message : 'UNKNOWN';
		if (msg === 'INVALID_ITEM') return json({ error: '올바르지 않은 아이템입니다.' }, { status: 400 });
		if (msg === 'ITEM_NOT_OWNED') return json({ error: '보유하지 않은 아이템입니다.' }, { status: 403 });
		throw err;
	}
};
