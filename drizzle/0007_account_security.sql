ALTER TABLE sessions ADD COLUMN session_id TEXT;
--> statement-breakpoint
ALTER TABLE sessions ADD COLUMN created_at TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX sessions_public_id ON sessions(session_id) WHERE session_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX sessions_user_expiry ON sessions(user_id,expires);
--> statement-breakpoint
CREATE TABLE account_delete_challenges (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, session_hash TEXT NOT NULL REFERENCES sessions(hash) ON DELETE CASCADE, challenge TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX account_delete_expiry ON account_delete_challenges(expires);
