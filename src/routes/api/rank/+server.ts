import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getAuthorByCookies, getAuthorRank, getLeaderboard } from '#lib/server/authors.ts';
import { withDb } from '#lib/server/db/index.ts';

export const GET: RequestHandler = async ({ cookies, url }) => {
	const limit = Number(url.searchParams.get('limit') ?? 30);
	const payload = await withDb(async (db) => {
		const [leaderboard, me] = await Promise.all([
			getLeaderboard(db, Number.isFinite(limit) ? limit : 30),
			getAuthorByCookies(db, cookies)
		]);
		const meRanked = me ? { ...me, rank: await getAuthorRank(db, me) } : null;
		return { leaderboard, me: meRanked };
	});

	return json(payload, {
		headers: { 'Cache-Control': 'no-cache' }
	});
};
