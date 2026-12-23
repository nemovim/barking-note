import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { DEFAULT_GRAPH_DEPTH, MAX_GRAPH_NODES, ROOT_THREAD_ID } from '#lib/constants.ts';
import { withDb } from '#lib/server/db/index.ts';
import { getLocalGraph } from '#lib/server/threads.ts';

export const GET: RequestHandler = async ({ url }) => {
	const centerId = url.searchParams.get('center') || ROOT_THREAD_ID;
	const depth = Number(url.searchParams.get('depth') ?? DEFAULT_GRAPH_DEPTH);
	const limit = Number(url.searchParams.get('limit') ?? MAX_GRAPH_NODES);

	const graph = await withDb((db) =>
		getLocalGraph(
			db,
			centerId,
			Number.isFinite(depth) ? depth : DEFAULT_GRAPH_DEPTH,
			Number.isFinite(limit) ? limit : MAX_GRAPH_NODES
		)
	);

	if (!graph) {
		return json({ error: '중심 메모를 찾을 수 없습니다.' }, { status: 404 });
	}

	return json(graph, {
		headers: {
			'Cache-Control': 'no-cache'
		}
	});
};
