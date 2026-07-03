-- Structured resume analysis: {parsed_resume, github_repos, score_breakdown}
ALTER TABLE resume_screenings ADD COLUMN IF NOT EXISTS analysis jsonb;
