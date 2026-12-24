-- Stripe Connect conditional payment and reconciliation. All monetary values in integer EUR cents.
CREATE TABLE payment_connect (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK(mode IN ('test','live')),
  platform_account_id TEXT NOT NULL,
  attempt_id TEXT NOT NULL UNIQUE,
  attempt_started INTEGER NOT NULL,
  stripe_account_id TEXT UNIQUE,
  created_at TEXT NOT NULL,
  PRIMARY KEY(user_id,mode,platform_account_id)
);
--> statement-breakpoint
-- No cascading deletion of financial history. Identifying live users is done only at read time.
CREATE TABLE payment_orders (
  id TEXT PRIMARY KEY,
  offer_id TEXT NOT NULL UNIQUE,
  listing_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  card_id TEXT NOT NULL,
  card_name TEXT NOT NULL,
  buyer_id TEXT NOT NULL,
  seller_id TEXT NOT NULL CHECK(seller_id<>buyer_id),
  quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 100000),
  amount_minor INTEGER NOT NULL CHECK(amount_minor BETWEEN 50 AND 99999999),
  fee_minor INTEGER NOT NULL CHECK(fee_minor>=0 AND fee_minor<amount_minor),
  currency TEXT NOT NULL CHECK(currency='EUR'),
  mode TEXT NOT NULL CHECK(mode IN ('test','live')),
  platform_account_id TEXT NOT NULL,
  seller_account_id TEXT NOT NULL CHECK(seller_account_id<>platform_account_id),
  checkout_nonce TEXT NOT NULL UNIQUE,
  checkout_started INTEGER,
  stripe_session_id TEXT UNIQUE,
  stripe_payment_intent_id TEXT UNIQUE,
  status TEXT NOT NULL CHECK(status IN ('reserved','checkout_open','paid','shipped','received','cancelled','review_required')),
  reason TEXT,
  shipping_ciphertext TEXT,
  tracking TEXT,
  paid_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX payment_active_listing ON payment_orders(listing_id)
WHERE status IN ('reserved','checkout_open','paid','shipped','received','review_required');
--> statement-breakpoint
CREATE INDEX payment_buyer ON payment_orders(buyer_id,created_at);
--> statement-breakpoint
CREATE INDEX payment_seller ON payment_orders(seller_id,created_at);
--> statement-breakpoint
CREATE TABLE payment_events (
  event_id TEXT PRIMARY KEY,
  mode TEXT NOT NULL CHECK(mode IN ('test','live')),
  order_id TEXT NOT NULL REFERENCES payment_orders(id),
  event_type TEXT NOT NULL,
  received_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TRIGGER validate_payment_order BEFORE INSERT ON payment_orders BEGIN
  SELECT CASE WHEN NEW.status<>'reserved' OR NEW.checkout_started IS NOT NULL OR NEW.stripe_session_id IS NOT NULL
    OR NOT EXISTS(
      SELECT 1 FROM offers o JOIN listings l ON l.id=o.listing_id
      JOIN collection c ON c.id=l.item_id JOIN cards d ON c.card_id=d.id
      JOIN payment_connect pc ON pc.user_id=l.seller_id
      WHERE o.id=NEW.offer_id AND o.status='pending' AND o.requester_id=NEW.buyer_id 
        AND l.id=NEW.listing_id AND l.seller_id=NEW.seller_id AND l.kind='sale' AND l.status='active'
        AND l.quantity=NEW.quantity AND l.currency=NEW.currency 
        AND abs(l.price*100.0 - NEW.amount_minor)<0.00001
        AND c.id=NEW.item_id AND c.user_id=l.seller_id AND c.card_id=NEW.card_id
        AND c.quantity>=NEW.quantity AND c.archived=0 AND c.transferred=0
        AND NOT (c.serial<>'' AND NEW.quantity<>1)
        AND d.name=NEW.card_name AND pc.mode=NEW.mode AND pc.platform_account_id=NEW.platform_account_id
        AND pc.stripe_account_id=NEW.seller_account_id
        AND EXISTS(SELECT 1 FROM users WHERE id=NEW.buyer_id)
        AND NOT EXISTS(SELECT 1 FROM offer_items WHERE offer_id=o.id)
        AND NOT EXISTS(SELECT 1 FROM social_blocks b WHERE (b.blocker_id=NEW.buyer_id AND b.blocked_id=NEW.seller_id) OR (b.blocker_id=NEW.seller_id AND b.blocked_id=NEW.buyer_id))
    ) THEN RAISE(ABORT,'constraint: purchase unavailable') END;
END;
--> statement-breakpoint
CREATE TRIGGER payment_lock_listing_update BEFORE UPDATE ON listings
WHEN EXISTS(SELECT 1 FROM payment_orders WHERE listing_id=OLD.id AND status IN ('reserved','checkout_open','review_required'))
AND (NEW.status<>OLD.status OR NEW.seller_id<>OLD.seller_id OR NEW.item_id<>OLD.item_id
 OR NEW.quantity<>OLD.quantity OR NEW.price IS NOT OLD.price OR NEW.currency<>OLD.currency OR NEW.kind<>OLD.kind)
BEGIN SELECT RAISE(ABORT,'constraint: reservation active'); END;
--> statement-breakpoint
CREATE TRIGGER payment_lock_listing_delete BEFORE DELETE ON listings
WHEN EXISTS(SELECT 1 FROM payment_orders WHERE listing_id=OLD.id AND status IN ('reserved','checkout_open','review_required'))
BEGIN SELECT RAISE(ABORT,'constraint: reservation active'); END;
--> statement-breakpoint
CREATE TRIGGER payment_lock_offer_update BEFORE UPDATE ON offers
WHEN EXISTS(SELECT 1 FROM payment_orders WHERE offer_id=OLD.id AND status IN ('reserved','checkout_open','review_required'))
AND (NEW.status<>OLD.status OR NEW.listing_id<>OLD.listing_id OR NEW.requester_id<>OLD.requester_id)
BEGIN SELECT RAISE(ABORT,'constraint: reservation active'); END;
--> statement-breakpoint
CREATE TRIGGER payment_lock_offer_delete BEFORE DELETE ON offers
WHEN EXISTS(SELECT 1 FROM payment_orders WHERE offer_id=OLD.id AND status IN ('reserved','checkout_open','review_required'))
BEGIN SELECT RAISE(ABORT,'constraint: reservation active'); END;
--> statement-breakpoint
CREATE TRIGGER payment_lock_user_delete BEFORE DELETE ON users
WHEN EXISTS(SELECT 1 FROM payment_orders WHERE (buyer_id=OLD.id OR seller_id=OLD.id)
 AND status IN ('reserved','checkout_open','paid','shipped','review_required'))
 OR EXISTS(SELECT 1 FROM payment_connect WHERE user_id=OLD.id)
BEGIN SELECT RAISE(ABORT,'constraint: open purchase or Stripe account requires resolution before account deletion'); END;
--> statement-breakpoint
CREATE TRIGGER payment_accept_sale_guard BEFORE UPDATE OF status ON offers
WHEN NEW.status='accepted' AND EXISTS(SELECT 1 FROM listings WHERE id=NEW.listing_id AND kind='sale')
AND NOT EXISTS(SELECT 1 FROM payment_orders WHERE offer_id=NEW.id AND status IN ('paid','shipped','received'))
BEGIN SELECT RAISE(ABORT,'constraint: verified payment required'); END;
--> statement-breakpoint
DROP TRIGGER accept_trade;
--> statement-breakpoint
CREATE TRIGGER accept_trade AFTER UPDATE OF status ON offers WHEN NEW.status='accepted' AND EXISTS (SELECT 1 FROM listings WHERE id=NEW.listing_id AND kind='trade') BEGIN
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
--> statement-breakpoint
-- Restrict transition direction, never automatically restore sold inventory.
CREATE TRIGGER payment_state_machine BEFORE UPDATE OF status ON payment_orders
WHEN NEW.status<>OLD.status AND NOT (
 (OLD.status='reserved' AND NEW.status IN ('checkout_open','cancelled','review_required'))
 OR (OLD.status='checkout_open' AND NEW.status IN ('paid','cancelled','review_required'))
 OR (OLD.status='paid' AND NEW.status IN ('shipped','review_required'))
 OR (OLD.status='shipped' AND NEW.status IN ('received','review_required'))
 OR (OLD.status='received' AND NEW.status='review_required')
)
BEGIN SELECT RAISE(ABORT,'constraint: payment state transition invalid'); END;
--> statement-breakpoint
CREATE TRIGGER payment_fulfill AFTER UPDATE OF status ON payment_orders
WHEN NEW.status='paid' AND OLD.status='checkout_open' BEGIN
  SELECT CASE WHEN NEW.stripe_session_id IS NULL OR NEW.stripe_payment_intent_id IS NULL
    OR NEW.shipping_ciphertext IS NULL OR NEW.paid_at IS NULL
    OR NOT EXISTS(
      SELECT 1 FROM offers o JOIN listings l ON l.id=o.listing_id JOIN collection c ON c.id=l.item_id
      WHERE o.id=NEW.offer_id AND o.status='pending' AND o.requester_id=NEW.buyer_id
        AND l.id=NEW.listing_id AND l.kind='sale' AND l.status='active' AND l.seller_id=NEW.seller_id
        AND l.quantity=NEW.quantity AND l.currency=NEW.currency AND abs(l.price*100.0-NEW.amount_minor)<0.00001
        AND c.id=NEW.item_id AND c.user_id=NEW.seller_id AND c.card_id=NEW.card_id AND c.quantity>=NEW.quantity
        AND c.archived=0 AND c.transferred=0 AND EXISTS(SELECT 1 FROM users WHERE id=NEW.buyer_id)
    ) THEN RAISE(ABORT,'constraint: inventory reconciliation required') END;
  UPDATE listings SET status='traded' WHERE id=NEW.listing_id;
  INSERT INTO collection(id,user_id,card_id,quantity,condition,language,variant,acquired_at,cost,currency,notes,album,archived,grading,serial,created_at)
  SELECT lower(hex(randomblob(16))),NEW.buyer_id,c.card_id,NEW.quantity,c.condition,c.language,c.variant,NEW.paid_at,
    NEW.amount_minor/(100.0*NEW.quantity),NEW.currency,'','',0,c.grading,c.serial,NEW.paid_at
    FROM collection c WHERE c.id=NEW.item_id;
  UPDATE collection SET archived=1,transferred=1 WHERE id=NEW.item_id AND quantity=NEW.quantity;
  UPDATE collection SET quantity=quantity-NEW.quantity WHERE id=NEW.item_id AND quantity>NEW.quantity AND archived=0;
  UPDATE offers SET status='accepted' WHERE id=NEW.offer_id AND status='pending';
  UPDATE offers SET status='declined' WHERE listing_id=NEW.listing_id AND id<>NEW.offer_id AND status='pending';
  INSERT INTO audit VALUES(lower(hex(randomblob(16))),NEW.buyer_id,'sale_payment_verified',NEW.id,NEW.paid_at);
END;
--> statement-breakpoint
CREATE TRIGGER payment_cancel AFTER UPDATE OF status ON payment_orders 
WHEN NEW.status='cancelled' AND OLD.status IN ('reserved','checkout_open') BEGIN
  UPDATE offers SET status='cancelled' WHERE id=NEW.offer_id AND status='pending';
  INSERT INTO audit VALUES(lower(hex(randomblob(16))),NULL,'sale_cancelled',NEW.id,NEW.updated_at);
END;
