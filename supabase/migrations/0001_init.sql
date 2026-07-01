-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Job specs table
CREATE TABLE IF NOT EXISTS job_specs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title           text NOT NULL,
  required_skills text[] DEFAULT '{}',
  nice_to_have    text[] DEFAULT '{}',
  years_exp       text DEFAULT '',
  education       text DEFAULT '',
  work_type       text DEFAULT '',
  employment_type text DEFAULT '',
  location        text DEFAULT '',
  raw_jd          text DEFAULT '',
  created_at      timestamptz DEFAULT now()
);

-- Resume screenings table
CREATE TABLE IF NOT EXISTS resume_screenings (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_spec_id     uuid REFERENCES job_specs(id) ON DELETE CASCADE,
  candidate_name  text DEFAULT '',
  resume_url      text DEFAULT '',
  resume_hash     text NOT NULL,
  score           int NOT NULL CHECK (score >= 0 AND score <= 100),
  reason          text DEFAULT '',
  eligibility     text NOT NULL CHECK (eligibility IN ('Eligible', 'Partially Eligible', 'Not Eligible')),
  created_at      timestamptz DEFAULT now()
);

-- Index for cache lookups
CREATE INDEX IF NOT EXISTS idx_screenings_cache
  ON resume_screenings (job_spec_id, resume_hash);

-- Index for listing screenings per job
CREATE INDEX IF NOT EXISTS idx_screenings_job
  ON resume_screenings (job_spec_id, created_at DESC);

-- RLS: enabled on both tables
-- Service role key (used server-side) bypasses RLS automatically.
-- No policies for anon/authenticated = deny all public access.
ALTER TABLE job_specs ENABLE ROW LEVEL SECURITY;
ALTER TABLE resume_screenings ENABLE ROW LEVEL SECURITY;

-- Explicit policies for service_role (redundant but documents intent)
CREATE POLICY "service_role_all_job_specs"
  ON job_specs
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "service_role_all_resume_screenings"
  ON resume_screenings
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Storage bucket for resumes (private)
INSERT INTO storage.buckets (id, name, public)
VALUES ('resumes', 'resumes', false)
ON CONFLICT DO NOTHING;

-- Storage RLS policies: only service_role can upload and read
CREATE POLICY "service_role_upload_resumes"
  ON storage.objects
  FOR INSERT
  TO service_role
  WITH CHECK (bucket_id = 'resumes');

CREATE POLICY "service_role_read_resumes"
  ON storage.objects
  FOR SELECT
  TO service_role
  USING (bucket_id = 'resumes');

CREATE POLICY "service_role_update_resumes"
  ON storage.objects
  FOR UPDATE
  TO service_role
  USING (bucket_id = 'resumes');

CREATE POLICY "service_role_delete_resumes"
  ON storage.objects
  FOR DELETE
  TO service_role
  USING (bucket_id = 'resumes');
