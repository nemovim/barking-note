import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getOrCreateAuthor } from '#lib/server/authors.ts';
import { withDb } from '#lib/server/db/index.ts';
import { rollGacha } from '#lib/server/shop.ts';

export const POST: RequestHandler = async ({ cookies, url }) => {
	const isHttps = url.protocol === 'https:';
	try {
		const result = await withDb(async (db, d1) => {
			const author = await getOrCreateAuthor(db, cookies, isHttps);
			return await rollGacha(db, d1, author.id);
		});
		return json(result, {
			headers: { 'Cache-Control': 'no-store' }
		});
	} catch (err) {
		const msg = err instanceof Error ? err.message : 'UNKNOWN';
		if (msg === 'INSUFFICIENT_BALANCE') return json({ error: '개껌이 부족해요.' }, { status: 409 });
		throw err;
	}
};
