import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { withDb } from '#lib/server/db/index.ts';
import { getSiteStats } from '#lib/server/stats.ts';

export const GET: RequestHandler = async () => {
	const stats = await withDb((db) => getSiteStats(db));
	return json(stats, {
		headers: {
			'Cache-Control': 'public, max-age=10'
		}
	});
};
