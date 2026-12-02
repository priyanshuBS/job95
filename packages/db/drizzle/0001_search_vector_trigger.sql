-- Keep jobs.search_vector in sync: title (A), company name (A), skills (B), description (C).
CREATE OR REPLACE FUNCTION jobs_search_vector_update() RETURNS trigger AS $$
DECLARE
  cname text;
BEGIN
  SELECT name INTO cname FROM companies WHERE id = NEW.company_id;
  NEW.search_vector :=
      setweight(to_tsvector('english', coalesce(NEW.title, '')), 'A')
   || setweight(to_tsvector('english', coalesce(cname, '')), 'A')
   || setweight(to_tsvector('english', coalesce(array_to_string(NEW.skills, ' '), '')), 'B')
   || setweight(to_tsvector('english', left(coalesce(NEW.description_text, ''), 5000)), 'C');
  RETURN NEW;
END
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DROP TRIGGER IF EXISTS jobs_search_vector_trg ON jobs;
--> statement-breakpoint
CREATE TRIGGER jobs_search_vector_trg
  BEFORE INSERT OR UPDATE OF title, skills, description_text, company_id ON jobs
  FOR EACH ROW EXECUTE FUNCTION jobs_search_vector_update();
