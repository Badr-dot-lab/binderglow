-- Preserve existing records; reject new duplicate pending offers atomically.
CREATE TRIGGER one_pending_offer_per_requester_listing BEFORE INSERT ON offers WHEN NEW.status='pending' AND EXISTS(SELECT 1 FROM offers WHERE requester_id=NEW.requester_id AND listing_id=NEW.listing_id AND status='pending') BEGIN SELECT RAISE(ABORT,'constraint: duplicate pending offer'); END;
--> statement-breakpoint
CREATE INDEX offers_pending_requester_listing ON offers(requester_id,listing_id,status);
