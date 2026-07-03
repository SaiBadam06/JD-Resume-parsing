-- Cache for GitHub API lookups so high-volume screening doesn't burn the rate limit.
-- key: "repo:<owner>/<name>" (data = GitHubRepo) or "user:<login>" (data = GitHubRepo[])
CREATE TABLE IF NOT EXISTS github_cache (
  key        text PRIMARY KEY,
  data       jsonb NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE github_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service_role_all_github_cache"
  ON github_cache
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
