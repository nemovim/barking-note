import type { PageServerLoad } from './$types';
import { getAuthorRank, getLeaderboard, getOrCreateAuthor } from '#lib/server/authors.ts';
import { withDb } from '#lib/server/db/index.ts';

export const load: PageServerLoad = async ({ cookies, url }) => {
	const isHttps = url.protocol === 'https:';
	return await withDb(async (db, d1) => {
		const me = await getOrCreateAuthor(db, cookies, isHttps, d1);
		const [myRank, leaderboard] = await Promise.all([
			getAuthorRank(db, me),
			getLeaderboard(db, 30)
		]);
		return {
			me: { ...me, rank: myRank },
			leaderboard
		};
	});
};
