CREATE TABLE IF NOT EXISTS rate_hits (
  bucket TEXT NOT NULL,
  ts BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS rate_hits_bucket_ts ON rate_hits (bucket, ts);

CREATE TABLE IF NOT EXISTS live_daily (
  day TEXT PRIMARY KEY,
  count INTEGER NOT NULL
);
