import { env } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';
import { ROOT_THREAD_CONTENT, ROOT_THREAD_ID } from '#lib/constants.ts';
import * as schema from './schema.ts';

export type AppDatabase = ReturnType<typeof getDb>;

export const getDb = (d1: D1Database) => drizzle(d1, { schema });

export function getD1(): D1Database {
	const d1 = env.DB;
	if (!d1) {
		throw new Error('D1 binding `DB` is not configured. Check cloudflare.config.ts.');
	}
	return d1;
}

const INIT_STATEMENTS = [
	`CREATE TABLE IF NOT EXISTS authors (
		id text PRIMARY KEY NOT NULL,
		token_hash text NOT NULL UNIQUE,
		nickname text NOT NULL,
		influence integer DEFAULT 0 NOT NULL,
		spent integer DEFAULT 0 NOT NULL,
		shiba_style text,
		note_count integer DEFAULT 0 NOT NULL,
		created_at integer NOT NULL,
		updated_at integer NOT NULL
	)`,
	`CREATE TABLE IF NOT EXISTS author_items (
		author_id text NOT NULL,
		item_id text NOT NULL,
		source text NOT NULL,
		created_at integer NOT NULL,
		PRIMARY KEY (author_id, item_id)
	)`,
	`CREATE INDEX IF NOT EXISTS idx_author_items_author ON author_items (author_id)`,
	`CREATE INDEX IF NOT EXISTS idx_authors_influence ON authors (influence, note_count)`,
	`CREATE INDEX IF NOT EXISTS idx_authors_token_hash ON authors (token_hash)`,
	`CREATE TABLE IF NOT EXISTS threads (
		id text PRIMARY KEY NOT NULL,
		parent_id text,
		author_id text,
		content text NOT NULL,
		depth integer DEFAULT 0 NOT NULL,
		child_count integer DEFAULT 0 NOT NULL,
		subtree_count integer DEFAULT 0 NOT NULL,
		rand real NOT NULL,
		created_at integer NOT NULL,
		updated_at integer NOT NULL
	)`,
	`CREATE INDEX IF NOT EXISTS idx_threads_parent_created ON threads (parent_id, created_at)`,
	`CREATE INDEX IF NOT EXISTS idx_threads_rand ON threads (rand)`,
	`CREATE INDEX IF NOT EXISTS idx_threads_child_count_rand ON threads (child_count, rand)`,
	`CREATE INDEX IF NOT EXISTS idx_threads_depth_rand ON threads (depth, rand)`
];

const UPGRADE_COLUMNS = [
	`ALTER TABLE threads ADD COLUMN author_id text`,
	`ALTER TABLE threads ADD COLUMN subtree_count integer DEFAULT 0 NOT NULL`,
	`ALTER TABLE authors ADD COLUMN spent integer DEFAULT 0 NOT NULL`,
	`ALTER TABLE authors ADD COLUMN shiba_style text`
];

const UPGRADE_INDEXES = [
	`CREATE INDEX IF NOT EXISTS idx_threads_created_at ON threads (created_at)`,
	`CREATE INDEX IF NOT EXISTS idx_threads_created_depth ON threads (created_at, depth)`,
	`CREATE INDEX IF NOT EXISTS idx_threads_parent_rand ON threads (parent_id, rand)`,
	`CREATE INDEX IF NOT EXISTS idx_threads_parent_subtree ON threads (parent_id, subtree_count)`,
	`CREATE INDEX IF NOT EXISTS idx_threads_author ON threads (author_id)`,
	`CREATE INDEX IF NOT EXISTS idx_threads_subtree ON threads (subtree_count)`,
	`CREATE INDEX IF NOT EXISTS idx_authors_created_at ON authors (created_at)`,
	`CREATE INDEX IF NOT EXISTS idx_authors_rank_sort ON authors (influence, note_count, created_at)`
];

function isSchemaMismatchError(err: unknown): boolean {
	const msg = err instanceof Error ? err.message : String(err);
	const causeMsg =
		err instanceof Error && err.cause instanceof Error ? err.cause.message : String(err ?? '');
	const combined = `${msg} ${causeMsg}`;
	return combined.includes('no such table') || combined.includes('no such column');
}

export async function ensureSchema(d1: D1Database): Promise<void> {
	const now = Date.now();
	await d1.batch(INIT_STATEMENTS.map((sql) => d1.prepare(sql)));

	// Safely migrate older local D1 schemas without dropping existing notes
	for (const stmt of UPGRADE_COLUMNS) {
		try {
			await d1.prepare(stmt).run();
		} catch (err) {
			const msg = err instanceof Error ? err.message : String(err);
			if (!msg.includes('duplicate column')) throw err;
		}
	}

	await d1.batch([
		...UPGRADE_INDEXES.map((sql) => d1.prepare(sql)),
		d1
			.prepare(
				`INSERT OR IGNORE INTO threads (id, parent_id, author_id, content, depth, child_count, subtree_count, rand, created_at, updated_at)
				 VALUES (?, NULL, NULL, ?, 0, 0, 0, 0.5, ?, ?)`
			)
			.bind(ROOT_THREAD_ID, ROOT_THREAD_CONTENT, now, now)
	]);
}

export async function withDb<T>(fn: (db: AppDatabase, d1: D1Database) => Promise<T>): Promise<T> {
	const d1 = getD1();
	const db = getDb(d1);
	try {
		return await fn(db, d1);
	} catch (err) {
		if (!isSchemaMismatchError(err)) throw err;
		await ensureSchema(d1);
		return await fn(db, d1);
	}
}
