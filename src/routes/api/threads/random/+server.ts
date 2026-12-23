import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { withDb } from '#lib/server/db/index.ts';
import { getRandomThread } from '#lib/server/threads.ts';
import type { RandomMode } from '#lib/types.ts';

const VALID_MODES = new Set<RandomMode>(['any', 'leaf', 'deep', 'active']);

export const GET: RequestHandler = async ({ url }) => {
	const rawMode = url.searchParams.get('mode') ?? 'any';
	const mode: RandomMode = VALID_MODES.has(rawMode as RandomMode) ? (rawMode as RandomMode) : 'any';
	const exclude = url.searchParams.get('exclude') ?? undefined;

	const thread = await withDb((db) => getRandomThread(db, mode, exclude));

	return json(
		{ thread },
		{
			headers: {
				'Cache-Control': 'no-store'
			}
		}
	);
};
