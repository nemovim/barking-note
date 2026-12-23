import { and, count, desc, gte, lt, max, ne } from 'drizzle-orm';
import { ROOT_THREAD_ID } from '#lib/constants.ts';
import type { SiteStats } from '#lib/types.ts';
import type { AppDatabase } from './db/index.ts';
import { authors, threads } from './db/schema.ts';

let cachedStats: { value: SiteStats; dayKey: number; expiresAt: number } | null = null;
const CACHE_TTL_MS = 30_000;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

function getKstDayStartMs(nowMs: number): number {
	const shifted = new Date(nowMs + KST_OFFSET_MS);
	const utcMidnight = Date.UTC(
		shifted.getUTCFullYear(),
		shifted.getUTCMonth(),
		shifted.getUTCDate()
	);
	return utcMidnight - KST_OFFSET_MS;
}

export function invalidateStatsCache() {
	cachedStats = null;
}

export async function getSiteStats(db: AppDatabase, forceFresh = false): Promise<SiteStats> {
	const now = Date.now();
	const todayStart = getKstDayStartMs(now);

	if (
		!forceFresh &&
		cachedStats &&
		cachedStats.dayKey === todayStart &&
		cachedStats.expiresAt > now
	) {
		return cachedStats.value;
	}

	const [
		allNotesRow,
		allAuthorsRow,
		allDeepestRow,
		prevDeepestRow,
		todayNotesRow,
		todayNewAuthorsRow
	] = await Promise.all([
		db.select({ total: count() }).from(threads).where(ne(threads.id, ROOT_THREAD_ID)).get(),
		db.select({ total: count() }).from(authors).get(),
		db
			.select({ depth: threads.depth })
			.from(threads)
			.orderBy(desc(threads.depth))
			.limit(1)
			.get(),
		db
			.select({ depth: max(threads.depth) })
			.from(threads)
			.where(lt(threads.createdAt, todayStart))
			.get(),
		db
			.select({ total: count() })
			.from(threads)
			.where(and(ne(threads.id, ROOT_THREAD_ID), gte(threads.createdAt, todayStart)))
			.get(),
		db.select({ total: count() }).from(authors).where(gte(authors.createdAt, todayStart)).get()
	]);

	const allMaxDepth = allDeepestRow?.depth ?? 0;
	const prevMaxDepth = prevDeepestRow?.depth ?? 0;

	const value: SiteStats = {
		today: {
			totalNotes: todayNotesRow?.total ?? 0,
			totalAuthors: todayNewAuthorsRow?.total ?? 0,
			maxDepth: Math.max(0, allMaxDepth - prevMaxDepth)
		},
		all: {
			totalNotes: allNotesRow?.total ?? 0,
			totalAuthors: allAuthorsRow?.total ?? 0,
			maxDepth: allMaxDepth
		}
	};

	cachedStats = { value, dayKey: todayStart, expiresAt: now + CACHE_TTL_MS };
	return value;
}
