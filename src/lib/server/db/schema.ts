import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const authors = sqliteTable(
	'authors',
	{
		id: text('id').primaryKey(),
		tokenHash: text('token_hash').notNull().unique(),
		nickname: text('nickname').notNull(),
		influence: integer('influence').notNull().default(0),
		spent: integer('spent').notNull().default(0),
		shibaStyle: text('shiba_style'),
		noteCount: integer('note_count').notNull().default(0),
		createdAt: integer('created_at').notNull(),
		updatedAt: integer('updated_at').notNull()
	},
	(table) => [
		index('idx_authors_influence').on(table.influence, table.noteCount),
		index('idx_authors_rank_sort').on(table.influence, table.noteCount, table.createdAt),
		index('idx_authors_created_at').on(table.createdAt),
		index('idx_authors_token_hash').on(table.tokenHash)
	]
);

export const authorItems = sqliteTable(
	'author_items',
	{
		authorId: text('author_id').notNull(),
		itemId: text('item_id').notNull(),
		source: text('source').notNull(),
		createdAt: integer('created_at').notNull()
	},
	(table) => [
		primaryKey({ columns: [table.authorId, table.itemId] }),
		index('idx_author_items_author').on(table.authorId)
	]
);

export const threads = sqliteTable(
	'threads',
	{
		id: text('id').primaryKey(),
		parentId: text('parent_id'),
		authorId: text('author_id'),
		content: text('content').notNull(),
		depth: integer('depth').notNull().default(0),
		childCount: integer('child_count').notNull().default(0),
		subtreeCount: integer('subtree_count').notNull().default(0),
		rand: real('rand').notNull(),
		createdAt: integer('created_at').notNull(),
		updatedAt: integer('updated_at').notNull()
	},
	(table) => [
		index('idx_threads_parent_created').on(table.parentId, table.createdAt),
		index('idx_threads_parent_rand').on(table.parentId, table.rand),
		index('idx_threads_parent_subtree').on(table.parentId, table.subtreeCount),
		index('idx_threads_created_at').on(table.createdAt),
		index('idx_threads_created_depth').on(table.createdAt, table.depth),
		index('idx_threads_author').on(table.authorId),
		index('idx_threads_rand').on(table.rand),
		index('idx_threads_child_count_rand').on(table.childCount, table.rand),
		index('idx_threads_depth_rand').on(table.depth, table.rand),
		index('idx_threads_subtree').on(table.subtreeCount)
	]
);

export type AuthorRow = typeof authors.$inferSelect;
export type NewAuthorRow = typeof authors.$inferInsert;
export type ThreadRow = typeof threads.$inferSelect;
export type NewThreadRow = typeof threads.$inferInsert;
