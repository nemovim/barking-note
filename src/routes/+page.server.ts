import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { DEFAULT_GRAPH_DEPTH, ROOT_THREAD_ID } from '#lib/constants.ts';
import { withDb } from '#lib/server/db/index.ts';
import { getSiteStats } from '#lib/server/stats.ts';
import { getLocalGraph, getRandomThread, getThreadView } from '#lib/server/threads.ts';

export const load: PageServerLoad = async ({ setHeaders }) => {
	setHeaders({ 'Cache-Control': 'no-store' });

	const { view, graph, stats } = await withDb(async (db) => {
		const landing = await getRandomThread(db, 'active');
		const targetId = landing?.id ?? ROOT_THREAD_ID;
		const [v, g, s] = await Promise.all([
			getThreadView(db, targetId),
			getLocalGraph(db, targetId, DEFAULT_GRAPH_DEPTH),
			getSiteStats(db)
		]);
		return { view: v, graph: g, stats: s };
	});

	if (!view) {
		error(500, '시작 메모를 불러오지 못했습니다.');
	}

	return {
		view,
		graph,
		stats
	};
};
