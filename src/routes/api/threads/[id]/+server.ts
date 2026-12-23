import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { withDb } from '#lib/server/db/index.ts';
import { getThreadView } from '#lib/server/threads.ts';

export const GET: RequestHandler = async ({ params, request }) => {
	const view = await withDb((db) => getThreadView(db, params.id));

	if (!view) {
		return json({ error: '메모를 찾을 수 없습니다.' }, { status: 404 });
	}

	const etag = `"${view.version}"`;
	if (request.headers.get('if-none-match') === etag) {
		return new Response(null, {
			status: 304,
			headers: {
				ETag: etag,
				'Cache-Control': 'no-cache'
			}
		});
	}

	return json(view, {
		headers: {
			ETag: etag,
			'Cache-Control': 'no-cache'
		}
	});
};
