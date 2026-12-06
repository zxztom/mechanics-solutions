CREATE TABLE site_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id TEXT NOT NULL UNIQUE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX site_feedback_visible_order ON site_feedback (hidden, id);
