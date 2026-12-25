CREATE TABLE settings (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  revision INTEGER NOT NULL DEFAULT 0,
  paused INTEGER NOT NULL DEFAULT 0 CHECK(paused IN (0, 1))
);
INSERT INTO settings (id) VALUES (1);

CREATE TABLE wishes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id TEXT NOT NULL UNIQUE,
  text_content TEXT NOT NULL,
  drawing_json TEXT NOT NULL CHECK(json_valid(drawing_json)),
  text_color TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  seed INTEGER NOT NULL,
  scale REAL NOT NULL,
  rotation REAL NOT NULL,
  is_hidden INTEGER NOT NULL DEFAULT 0 CHECK(is_hidden IN (0, 1)),
  revision INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX wishes_revision ON wishes(revision);
CREATE INDEX wishes_created ON wishes(created_at DESC, id DESC);

-- Each write increments a single cursor inside the same SQLite transaction.
-- Updated rows supersede earlier versions, including tombstones for hidden wishes.
CREATE TRIGGER wish_added AFTER INSERT ON wishes BEGIN
  UPDATE settings SET revision = revision + 1 WHERE id = 1;
  UPDATE wishes SET revision = (SELECT revision FROM settings WHERE id = 1) WHERE id = NEW.id;
END;
CREATE TRIGGER wish_moderated AFTER UPDATE OF is_hidden ON wishes
WHEN OLD.is_hidden <> NEW.is_hidden BEGIN
  UPDATE settings SET revision = revision + 1 WHERE id = 1;
  UPDATE wishes SET revision = (SELECT revision FROM settings WHERE id = 1),
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = NEW.id;
END;
CREATE TRIGGER paused_changed AFTER UPDATE OF paused ON settings
WHEN OLD.paused <> NEW.paused BEGIN
  UPDATE settings SET revision = revision + 1 WHERE id = 1;
END;

CREATE TABLE throttle (
  bucket TEXT PRIMARY KEY,
  expires INTEGER NOT NULL,
  hits INTEGER NOT NULL
);
CREATE INDEX throttle_expiry ON throttle(expires);
