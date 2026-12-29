-- NULL means the post has no author: it was written before accounts existed,
-- or its author's account was deleted (SET NULL keeps the post).
ALTER TABLE posts
    ADD COLUMN author_id bigint REFERENCES users (id) ON DELETE SET NULL;

-- Postgres doesn't index foreign keys on its own.
CREATE INDEX posts_author_id_idx ON posts (author_id);
