CREATE TABLE trade_reviews (id TEXT PRIMARY KEY, offer_id TEXT NOT NULL REFERENCES offers(id) ON DELETE CASCADE, reviewer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), comment TEXT NOT NULL CHECK(length(comment)<=500), kind TEXT NOT NULL CHECK(kind IN ('sale','trade')), created_at TEXT NOT NULL, UNIQUE(offer_id,reviewer_id), CHECK(reviewer_id!=target_id));
--> statement-breakpoint
CREATE INDEX trade_reviews_target ON trade_reviews(target_id,created_at);
--> statement-breakpoint
CREATE TABLE sale_ledger (order_id TEXT PRIMARY KEY REFERENCES payment_orders(id), seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, amount_minor INTEGER NOT NULL, fee_minor INTEGER NOT NULL, cost REAL, cost_currency TEXT, currency TEXT NOT NULL, quantity INTEGER NOT NULL, paid_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TRIGGER sale_ledger_record AFTER UPDATE OF status ON payment_orders WHEN NEW.status='paid' AND OLD.status='checkout_open' BEGIN INSERT OR IGNORE INTO sale_ledger SELECT NEW.id,NEW.seller_id,NEW.amount_minor,NEW.fee_minor,c.cost,c.currency,NEW.currency,NEW.quantity,NEW.paid_at FROM collection c WHERE c.id=NEW.item_id; END;
--> statement-breakpoint
CREATE TABLE price_job_runs (id TEXT PRIMARY KEY, checked INTEGER NOT NULL, refreshed INTEGER NOT NULL, errors INTEGER NOT NULL, created_at TEXT NOT NULL);
