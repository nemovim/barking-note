import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getOrCreateAuthor } from '#lib/server/authors.ts';
import { withDb } from '#lib/server/db/index.ts';
import { getOwnedItemIds, grantStarterItems } from '#lib/server/shop.ts';

export const GET: RequestHandler = async ({ cookies, url }) => {
	const isHttps = url.protocol === 'https:';
	const payload = await withDb(async (db, d1) => {
		const author = await getOrCreateAuthor(db, cookies, isHttps, d1);
		let owned = await getOwnedItemIds(db, author.id);
		let shibaStyle = author.shibaStyle;

		if (owned.length === 0) {
			const starter = await grantStarterItems(d1, author.id);
			owned = starter.owned;
			shibaStyle = shibaStyle ?? starter.shibaStyle;
		}

		return {
			authorId: author.id,
			balance: author.balance,
			influence: author.influence,
			spent: author.spent,
			shibaStyle,
			owned
		};
	});

	return json(payload, {
		headers: { 'Cache-Control': 'no-store' }
	});
};
