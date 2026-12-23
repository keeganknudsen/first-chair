-- One row per logged-in browser. The cookie holds a random token; we store
-- only its SHA-256 hash, so a leaked database can't be used to log in.
CREATE TABLE sessions (
    token_hash  text PRIMARY KEY,
    user_id     bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at  timestamptz NOT NULL DEFAULT now(),
    expires_at  timestamptz NOT NULL
);

-- Postgres doesn't index foreign keys on its own. This keeps the cascade
-- delete fast and lets us find or remove all of a user's sessions later.
CREATE INDEX sessions_user_id_idx ON sessions (user_id);
