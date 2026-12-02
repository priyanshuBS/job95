-- Freshness = earlier of first_seen_at and posted_at; used for ordering and cursor pagination on the site.
CREATE INDEX IF NOT EXISTS jobs_fresh_idx ON jobs ((least(first_seen_at, coalesce(posted_at, first_seen_at))) DESC, id DESC) WHERE status = 'open';
