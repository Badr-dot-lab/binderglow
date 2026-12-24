CREATE TABLE social_follows (
  follower_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  followee_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY(follower_id,followee_id), CHECK(follower_id!=followee_id)
);
--> statement-breakpoint
CREATE INDEX social_follows_incoming ON social_follows(followee_id,created_at);
--> statement-breakpoint
CREATE TABLE social_blocks (
  blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY(blocker_id,blocked_id), CHECK(blocker_id!=blocked_id)
);
--> statement-breakpoint
CREATE INDEX social_blocks_incoming ON social_blocks(blocked_id,blocker_id);
--> statement-breakpoint
CREATE TABLE profile_grants (
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  viewer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY(owner_id,viewer_id), CHECK(owner_id!=viewer_id)
);
--> statement-breakpoint
CREATE INDEX profile_grants_viewer ON profile_grants(viewer_id,owner_id);
--> statement-breakpoint
CREATE TABLE social_messages (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
  created_at TEXT NOT NULL,
  read_at TEXT,
  CHECK(sender_id!=recipient_id)
);
--> statement-breakpoint
CREATE INDEX social_messages_sender ON social_messages(sender_id,recipient_id,created_at,id);
--> statement-breakpoint
CREATE INDEX social_messages_recipient ON social_messages(recipient_id,sender_id,created_at,id);
--> statement-breakpoint
CREATE TABLE social_notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK(type IN ('follow','message','share')),
  created_at TEXT NOT NULL,
  read_at TEXT,
  CHECK(user_id!=actor_id)
);
--> statement-breakpoint
CREATE INDEX social_notifications_for_user ON social_notifications(user_id,created_at,id);
--> statement-breakpoint
CREATE TABLE social_events (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT REFERENCES collection(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK(type IN ('profile_public','follow','collection_add')),
  created_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX social_events_recent ON social_events(created_at,id);
--> statement-breakpoint
CREATE INDEX social_events_actor ON social_events(actor_id,created_at);
--> statement-breakpoint
CREATE TABLE social_reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 120),
  details TEXT NOT NULL CHECK(length(details)<=2000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','reviewed','dismissed')),
  created_at TEXT NOT NULL,
  CHECK(reporter_id!=subject_id)
);
--> statement-breakpoint
CREATE UNIQUE INDEX social_reports_pending_once ON social_reports(reporter_id,subject_id) WHERE status='pending';
--> statement-breakpoint
CREATE INDEX social_reports_moderation ON social_reports(status,created_at);
--> statement-breakpoint
CREATE TRIGGER social_follow_guard BEFORE INSERT ON social_follows BEGIN
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.followee_id AND visibility='public') OR EXISTS(SELECT 1 FROM social_blocks b WHERE (b.blocker_id=NEW.follower_id AND b.blocked_id=NEW.followee_id) OR (b.blocker_id=NEW.followee_id AND b.blocked_id=NEW.follower_id)) THEN RAISE(ABORT,'social follow unavailable') END;
END;
--> statement-breakpoint
CREATE TRIGGER social_follow_created AFTER INSERT ON social_follows BEGIN
  INSERT INTO social_notifications(id,user_id,actor_id,type,created_at) VALUES(lower(hex(randomblob(16))),NEW.followee_id,NEW.follower_id,'follow',NEW.created_at);
  INSERT INTO social_events(id,actor_id,target_id,type,created_at) SELECT lower(hex(randomblob(16))),NEW.follower_id,NEW.followee_id,'follow',NEW.created_at WHERE EXISTS(SELECT 1 FROM users WHERE id=NEW.follower_id AND visibility='public');
END;
--> statement-breakpoint
CREATE TRIGGER social_follow_removed AFTER DELETE ON social_follows BEGIN
  DELETE FROM social_events WHERE type='follow' AND actor_id=OLD.follower_id AND target_id=OLD.followee_id;
END;
--> statement-breakpoint
CREATE TRIGGER social_grant_guard BEFORE INSERT ON profile_grants BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM social_blocks b WHERE (b.blocker_id=NEW.owner_id AND b.blocked_id=NEW.viewer_id) OR (b.blocker_id=NEW.viewer_id AND b.blocked_id=NEW.owner_id)) THEN RAISE(ABORT,'social share unavailable') END;
END;
--> statement-breakpoint
CREATE TRIGGER social_grant_created AFTER INSERT ON profile_grants BEGIN
  INSERT INTO social_notifications(id,user_id,actor_id,type,created_at) VALUES(lower(hex(randomblob(16))),NEW.viewer_id,NEW.owner_id,'share',NEW.created_at);
END;
--> statement-breakpoint
CREATE TRIGGER social_block_created AFTER INSERT ON social_blocks BEGIN
  DELETE FROM social_follows WHERE (follower_id=NEW.blocker_id AND followee_id=NEW.blocked_id) OR (follower_id=NEW.blocked_id AND followee_id=NEW.blocker_id);
  DELETE FROM profile_grants WHERE (owner_id=NEW.blocker_id AND viewer_id=NEW.blocked_id) OR (owner_id=NEW.blocked_id AND viewer_id=NEW.blocker_id);
  DELETE FROM social_notifications WHERE (user_id=NEW.blocker_id AND actor_id=NEW.blocked_id) OR (user_id=NEW.blocked_id AND actor_id=NEW.blocker_id);
END;
--> statement-breakpoint
CREATE TABLE social_trade_links (
  user_low TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_high TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY(user_low,user_high), CHECK(user_low<user_high)
);
--> statement-breakpoint
CREATE TRIGGER social_message_guard BEFORE INSERT ON social_messages BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM social_blocks b WHERE (b.blocker_id=NEW.sender_id AND b.blocked_id=NEW.recipient_id) OR (b.blocker_id=NEW.recipient_id AND b.blocked_id=NEW.sender_id)) OR NOT (
    (EXISTS(SELECT 1 FROM social_follows WHERE follower_id=NEW.sender_id AND followee_id=NEW.recipient_id) AND EXISTS(SELECT 1 FROM social_follows WHERE follower_id=NEW.recipient_id AND followee_id=NEW.sender_id))
    OR EXISTS(SELECT 1 FROM social_trade_links WHERE user_low=min(NEW.sender_id,NEW.recipient_id) AND user_high=max(NEW.sender_id,NEW.recipient_id))
    OR EXISTS(SELECT 1 FROM offers o JOIN listings l ON l.id=o.listing_id WHERE o.status='accepted' AND ((o.requester_id=NEW.sender_id AND l.seller_id=NEW.recipient_id) OR (o.requester_id=NEW.recipient_id AND l.seller_id=NEW.sender_id)))
  ) THEN RAISE(ABORT,'social message unavailable') END;
END;
--> statement-breakpoint
CREATE TRIGGER social_message_created AFTER INSERT ON social_messages BEGIN
  INSERT INTO social_notifications(id,user_id,actor_id,type,created_at) VALUES(lower(hex(randomblob(16))),NEW.recipient_id,NEW.sender_id,'message',NEW.created_at);
END;
--> statement-breakpoint
CREATE TRIGGER social_profile_public AFTER UPDATE OF visibility ON users WHEN NEW.visibility='public' AND OLD.visibility!='public' BEGIN
  INSERT INTO social_events(id,actor_id,type,created_at) VALUES(lower(hex(randomblob(16))),NEW.id,'profile_public',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;
--> statement-breakpoint
CREATE TRIGGER social_profile_private AFTER UPDATE OF visibility ON users WHEN NEW.visibility!='public' AND OLD.visibility='public' BEGIN
  DELETE FROM social_events WHERE actor_id=NEW.id OR target_id=NEW.id;
END;
--> statement-breakpoint
CREATE TRIGGER social_collection_added AFTER INSERT ON collection WHEN NEW.archived=0 AND NEW.transferred=0 AND EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND visibility='public') BEGIN
  INSERT INTO social_events(id,actor_id,item_id,type,created_at) VALUES(lower(hex(randomblob(16))),NEW.user_id,NEW.id,'collection_add',NEW.created_at);
END;
--> statement-breakpoint
CREATE TRIGGER social_collection_removed AFTER UPDATE OF archived,transferred,user_id ON collection WHEN NEW.archived=1 OR NEW.transferred=1 OR NEW.user_id!=OLD.user_id BEGIN
  DELETE FROM social_events WHERE item_id=OLD.id;
END;
--> statement-breakpoint
CREATE TRIGGER social_trade_link_created AFTER UPDATE OF status ON offers WHEN NEW.status='accepted' AND OLD.status='pending' BEGIN
  INSERT OR IGNORE INTO social_trade_links(user_low,user_high,created_at)
  SELECT min(NEW.requester_id,l.seller_id),max(NEW.requester_id,l.seller_id),strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM listings l WHERE l.id=NEW.listing_id AND NEW.requester_id!=l.seller_id;
END;
