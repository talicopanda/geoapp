CREATE TABLE subscribers (
  chat_id INTEGER PRIMARY KEY,
  time_zone TEXT NOT NULL,
  hour INTEGER NOT NULL,
  next_send_at INTEGER NOT NULL
);
CREATE INDEX subscribers_next_send_at ON subscribers (next_send_at);
