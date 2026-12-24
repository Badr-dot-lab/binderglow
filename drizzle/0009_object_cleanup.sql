CREATE TABLE object_cleanup (object_key TEXT PRIMARY KEY, created_at TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, last_attempt_at TEXT);
--> statement-breakpoint
CREATE TRIGGER item_image_cleanup_deleted AFTER DELETE ON item_images BEGIN INSERT OR IGNORE INTO object_cleanup(object_key,created_at) VALUES(OLD.object_key,strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
--> statement-breakpoint
CREATE TRIGGER item_image_cleanup_replaced AFTER UPDATE OF object_key ON item_images WHEN NEW.object_key!=OLD.object_key BEGIN INSERT OR IGNORE INTO object_cleanup(object_key,created_at) VALUES(OLD.object_key,strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
--> statement-breakpoint
ALTER TABLE price_job_runs ADD COLUMN cleanup_pending INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE price_job_runs ADD COLUMN cleanup_errors INTEGER NOT NULL DEFAULT 0;
