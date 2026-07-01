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

-- RLS: disable for now (service role key used server-side only)
ALTER TABLE job_specs DISABLE ROW LEVEL SECURITY;
ALTER TABLE resume_screenings DISABLE ROW LEVEL SECURITY;

-- Storage bucket for resumes
INSERT INTO storage.buckets (id, name, public)
VALUES ('resumes', 'resumes', false)
ON CONFLICT DO NOTHING;
