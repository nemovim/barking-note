-- Consumable bone-treat currency ("개껌"), equipped Shiba customization, and owned item inventory
ALTER TABLE authors ADD COLUMN spent integer DEFAULT 0 NOT NULL;
ALTER TABLE authors ADD COLUMN shiba_style text;

CREATE TABLE IF NOT EXISTS author_items (
	author_id text NOT NULL,
	item_id text NOT NULL,
	source text NOT NULL,
	created_at integer NOT NULL,
	PRIMARY KEY (author_id, item_id)
);

CREATE INDEX IF NOT EXISTS idx_author_items_author ON author_items (author_id);
