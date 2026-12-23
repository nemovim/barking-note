-- Scale & random-sampling indexes for high thread/author counts
CREATE INDEX IF NOT EXISTS idx_authors_created_at ON authors (created_at);
CREATE INDEX IF NOT EXISTS idx_authors_rank_sort ON authors (influence DESC, note_count DESC, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_threads_created_depth ON threads (created_at, depth);
CREATE INDEX IF NOT EXISTS idx_threads_parent_rand ON threads (parent_id, rand);
CREATE INDEX IF NOT EXISTS idx_threads_parent_subtree ON threads (parent_id, subtree_count DESC);
