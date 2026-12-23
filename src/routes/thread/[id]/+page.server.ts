import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { DEFAULT_GRAPH_DEPTH } from '#lib/constants.ts';
import { withDb } from '#lib/server/db/index.ts';
import { getSiteStats } from '#lib/server/stats.ts';
import { getLocalGraph, getThreadView } from '#lib/server/threads.ts';

export const load: PageServerLoad = async ({ params }) => {
	const { view, graph, stats } = await withDb(async (db) => {
		const [v, g, s] = await Promise.all([
			getThreadView(db, params.id),
			getLocalGraph(db, params.id, DEFAULT_GRAPH_DEPTH),
			getSiteStats(db)
		]);
		return { view: v, graph: g, stats: s };
	});

	if (!view) {
		error(404, '존재하지 않는 메모입니다.');
	}

	return {
		view,
		graph,
		stats
	};
};
