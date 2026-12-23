CREATE TABLE IF NOT EXISTS `authors` (
	`id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL UNIQUE,
	`nickname` text NOT NULL,
	`influence` integer DEFAULT 0 NOT NULL,
	`note_count` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);

CREATE INDEX IF NOT EXISTS `idx_authors_influence` ON `authors` (`influence`, `note_count`);
CREATE INDEX IF NOT EXISTS `idx_authors_token_hash` ON `authors` (`token_hash`);

CREATE TABLE IF NOT EXISTS `threads` (
	`id` text PRIMARY KEY NOT NULL,
	`parent_id` text,
	`author_id` text,
	`content` text NOT NULL,
	`depth` integer DEFAULT 0 NOT NULL,
	`child_count` integer DEFAULT 0 NOT NULL,
	`subtree_count` integer DEFAULT 0 NOT NULL,
	`rand` real NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);

CREATE INDEX IF NOT EXISTS `idx_threads_parent_created` ON `threads` (`parent_id`, `created_at`);
CREATE INDEX IF NOT EXISTS `idx_threads_created_at` ON `threads` (`created_at`);
CREATE INDEX IF NOT EXISTS `idx_threads_author` ON `threads` (`author_id`);
CREATE INDEX IF NOT EXISTS `idx_threads_rand` ON `threads` (`rand`);
CREATE INDEX IF NOT EXISTS `idx_threads_child_count_rand` ON `threads` (`child_count`, `rand`);
CREATE INDEX IF NOT EXISTS `idx_threads_depth_rand` ON `threads` (`depth`, `rand`);
CREATE INDEX IF NOT EXISTS `idx_threads_subtree` ON `threads` (`subtree_count`);

INSERT OR IGNORE INTO `threads` (`id`, `parent_id`, `author_id`, `content`, `depth`, `child_count`, `subtree_count`, `rand`, `created_at`, `updated_at`)
VALUES (
	'012345678901234567890123',
	NULL,
	NULL,
	'멍!',
	0,
	0,
	0,
	0.5,
	1673091290000,
	1673091290000
);
