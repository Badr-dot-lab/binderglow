CREATE TABLE users (id TEXT PRIMARY KEY, handle TEXT NOT NULL UNIQUE COLLATE NOCASE, key_json TEXT NOT NULL, visibility TEXT DEFAULT 'private' CHECK(visibility IN ('private','public')), created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE challenges (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, purpose TEXT NOT NULL CHECK(purpose IN ('login','register')), challenge TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE sessions (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE limits (key TEXT PRIMARY KEY, window INTEGER NOT NULL, count INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE cards (id TEXT PRIMARY KEY, game TEXT NOT NULL, name TEXT NOT NULL, data TEXT NOT NULL, seen_at TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX cards_lookup ON cards(game,name);
--> statement-breakpoint
CREATE TABLE prices (card_id TEXT NOT NULL REFERENCES cards(id), source TEXT NOT NULL, currency TEXT NOT NULL, kind TEXT NOT NULL, observed_at TEXT NOT NULL, amount REAL NOT NULL CHECK(amount>=0), PRIMARY KEY(card_id,source,currency,kind,observed_at));
--> statement-breakpoint
CREATE TABLE collection (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, card_id TEXT NOT NULL REFERENCES cards(id), quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 100000), condition TEXT NOT NULL DEFAULT 'unknown', language TEXT NOT NULL DEFAULT '', variant TEXT NOT NULL DEFAULT '', acquired_at TEXT, cost REAL CHECK(cost>=0), currency TEXT NOT NULL DEFAULT 'EUR', notes TEXT NOT NULL DEFAULT '', album TEXT NOT NULL DEFAULT '', archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)), grading TEXT NOT NULL DEFAULT '', serial TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, transferred INTEGER NOT NULL DEFAULT 0 CHECK(transferred IN (0,1)));
--> statement-breakpoint
CREATE INDEX collection_owner ON collection(user_id, archived);
--> statement-breakpoint
CREATE TABLE wishlist (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, card_id TEXT NOT NULL REFERENCES cards(id), UNIQUE(user_id,card_id));
--> statement-breakpoint
CREATE TABLE listings (id TEXT PRIMARY KEY, seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, item_id TEXT NOT NULL REFERENCES collection(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('sale','trade')), quantity INTEGER NOT NULL CHECK(quantity>0), price REAL CHECK(price>=0), currency TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','withdrawn','traded')), created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE UNIQUE INDEX one_active_listing ON listings(item_id) WHERE status='active';
--> statement-breakpoint
CREATE TABLE offers (id TEXT PRIMARY KEY, listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE, requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','declined','cancelled')), message TEXT NOT NULL, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE offer_items (offer_id TEXT NOT NULL REFERENCES offers(id) ON DELETE CASCADE, item_id TEXT NOT NULL, quantity INTEGER NOT NULL, PRIMARY KEY(offer_id,item_id));
--> statement-breakpoint
CREATE TABLE audit (id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE SET NULL, event TEXT NOT NULL, object_id TEXT NOT NULL, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TRIGGER validate_listing BEFORE INSERT ON listings WHEN NEW.status='active' BEGIN SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM collection WHERE id=NEW.item_id AND user_id=NEW.seller_id AND quantity>=NEW.quantity AND archived=0 AND transferred=0 AND NOT EXISTS(SELECT 1 FROM offer_items oi JOIN offers o ON o.id=oi.offer_id WHERE oi.item_id=collection.id AND o.status='pending')) THEN RAISE(ABORT,'invalid item') END; END;
--> statement-breakpoint
CREATE TRIGGER lock_collection_update BEFORE UPDATE OF quantity,card_id,archived,user_id,condition,language,variant,grading,serial ON collection WHEN (OLD.transferred=1 OR ((EXISTS(SELECT 1 FROM listings WHERE item_id=OLD.id AND status='active') OR EXISTS(SELECT 1 FROM offer_items oi JOIN offers o ON o.id=oi.offer_id WHERE oi.item_id=OLD.id AND o.status='pending')) AND (NEW.quantity!=OLD.quantity OR NEW.card_id!=OLD.card_id OR NEW.archived!=OLD.archived OR NEW.user_id!=OLD.user_id OR NEW.condition!=OLD.condition OR NEW.language!=OLD.language OR NEW.variant!=OLD.variant OR NEW.grading!=OLD.grading OR NEW.serial!=OLD.serial))) BEGIN SELECT RAISE(ABORT,'active listing or offer'); END;
--> statement-breakpoint
CREATE TRIGGER lock_collection_delete BEFORE DELETE ON collection WHEN EXISTS(SELECT 1 FROM listings WHERE item_id=OLD.id AND status='active') OR EXISTS(SELECT 1 FROM offer_items oi JOIN offers o ON o.id=oi.offer_id WHERE oi.item_id=OLD.id AND o.status='pending') BEGIN SELECT RAISE(ABORT,'active listing or offer'); END;
--> statement-breakpoint
CREATE TRIGGER validate_offer_item BEFORE INSERT ON offer_items BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM collection c JOIN offers o ON o.id=NEW.offer_id WHERE c.id=NEW.item_id AND c.user_id=o.requester_id AND c.quantity=NEW.quantity AND c.archived=0 AND c.transferred=0 AND NOT EXISTS(SELECT 1 FROM listings WHERE item_id=c.id AND status='active') AND NOT EXISTS(SELECT 1 FROM offer_items oi JOIN offers oo ON oo.id=oi.offer_id WHERE oi.item_id=c.id AND oo.status='pending')) THEN RAISE(ABORT,'offer items unavailable') END; END;
--> statement-breakpoint
CREATE TRIGGER accept_trade AFTER UPDATE OF status ON offers WHEN NEW.status='accepted' BEGIN
SELECT CASE WHEN OLD.status!='pending' OR NOT EXISTS(SELECT 1 FROM listings l JOIN collection c ON c.id=l.item_id WHERE l.id=NEW.listing_id AND l.kind='trade' AND l.status='active' AND c.user_id=l.seller_id AND c.quantity>=l.quantity AND c.archived=0 AND c.transferred=0 AND l.seller_id!=NEW.requester_id) THEN RAISE(ABORT,'listing unavailable') END;
SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM offer_items WHERE offer_id=NEW.id) OR EXISTS(SELECT 1 FROM offer_items oi LEFT JOIN collection c ON c.id=oi.item_id WHERE oi.offer_id=NEW.id AND (c.id IS NULL OR c.user_id!=NEW.requester_id OR c.quantity!=oi.quantity OR c.archived!=0 OR c.transferred!=0 OR EXISTS(SELECT 1 FROM listings WHERE item_id=c.id AND status='active'))) THEN RAISE(ABORT,'offer items unavailable') END;
UPDATE listings SET status='traded' WHERE id=NEW.listing_id;
INSERT INTO collection(id,user_id,card_id,quantity,condition,language,variant,acquired_at,cost,currency,notes,album,archived,grading,serial,created_at) SELECT lower(hex(randomblob(16))),NEW.requester_id,c.card_id,l.quantity,c.condition,c.language,c.variant,strftime('%Y-%m-%dT%H:%M:%fZ','now'),NULL,c.currency,'','',0,c.grading,c.serial,strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM listings l JOIN collection c ON c.id=l.item_id WHERE l.id=NEW.listing_id;
UPDATE collection SET archived=1,transferred=1 WHERE id=(SELECT item_id FROM listings WHERE id=NEW.listing_id) AND quantity=(SELECT quantity FROM listings WHERE id=NEW.listing_id);
UPDATE collection SET quantity=quantity-(SELECT quantity FROM listings WHERE id=NEW.listing_id) WHERE id=(SELECT item_id FROM listings WHERE id=NEW.listing_id) AND archived=0 AND quantity>(SELECT quantity FROM listings WHERE id=NEW.listing_id);
UPDATE collection SET user_id=(SELECT seller_id FROM listings WHERE id=NEW.listing_id),cost=NULL,notes='',album='',acquired_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id IN (SELECT item_id FROM offer_items WHERE offer_id=NEW.id);
UPDATE offers SET status='declined' WHERE listing_id=NEW.listing_id AND id!=NEW.id AND status='pending';
INSERT INTO audit VALUES(lower(hex(randomblob(16))),NEW.requester_id,'trade_accepted',NEW.id,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;
