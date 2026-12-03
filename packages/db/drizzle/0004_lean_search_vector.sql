-- Keep the database small as the company list grows (Neon free tier = 0.5 GB).
-- The search vector only needs the start of a description: title, company and skills carry most of the signal.
CREATE OR REPLACE FUNCTION jobs_search_vector_update() RETURNS trigger AS $$
DECLARE
  cname text;
BEGIN
  SELECT name INTO cname FROM companies WHERE id = NEW.company_id;
  NEW.search_vector :=
      setweight(to_tsvector('english', coalesce(NEW.title, '')), 'A')
   || setweight(to_tsvector('english', coalesce(cname, '')), 'A')
   || setweight(to_tsvector('english', coalesce(array_to_string(NEW.skills, ' '), '')), 'B')
   || setweight(to_tsvector('english', left(coalesce(NEW.description_text, ''), 1500)), 'C');
  RETURN NEW;
END
$$ LANGUAGE plpgsql;
--> statement-breakpoint
-- Rebuild existing vectors with the shorter input (fires the trigger).
UPDATE jobs SET title = title;
--> statement-breakpoint
-- Rejected (non-duplicate) jobs are kept only so they aren't re-processed; they never need their text.
UPDATE jobs SET description_text = NULL WHERE status = 'rejected' AND coalesce(reject_reason, '') <> 'duplicate';
