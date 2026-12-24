CREATE TABLE price_alerts (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, card_id TEXT NOT NULL REFERENCES cards(id), threshold REAL NOT NULL CHECK(threshold>0), currency TEXT NOT NULL, created_at TEXT NOT NULL, last_below INTEGER NOT NULL DEFAULT 0 CHECK(last_below IN (0,1)), last_observed_at TEXT, UNIQUE(user_id,card_id,currency));
--> statement-breakpoint
CREATE INDEX price_alert_card ON price_alerts(card_id,currency);
--> statement-breakpoint
CREATE TABLE price_alert_events (id TEXT PRIMARY KEY, alert_id TEXT NOT NULL REFERENCES price_alerts(id) ON DELETE CASCADE, threshold REAL NOT NULL, amount REAL NOT NULL, currency TEXT NOT NULL, observed_at TEXT NOT NULL, read_at TEXT, UNIQUE(alert_id,observed_at));
