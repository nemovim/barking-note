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

ALTER TABLE `threads` ADD COLUMN `author_id` text;
ALTER TABLE `threads` ADD COLUMN `subtree_count` integer DEFAULT 0 NOT NULL;

CREATE INDEX IF NOT EXISTS `idx_threads_created_at` ON `threads` (`created_at`);
CREATE INDEX IF NOT EXISTS `idx_threads_author` ON `threads` (`author_id`);
CREATE INDEX IF NOT EXISTS `idx_threads_subtree` ON `threads` (`subtree_count`);
