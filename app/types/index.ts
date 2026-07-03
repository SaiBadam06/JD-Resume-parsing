export interface JobSpec {
  id: string
  title: string
  required_skills: string[]
  nice_to_have: string[]
  years_exp: string
  education: string
  work_type: string
  employment_type: string
  location: string
  raw_jd: string
  created_at: string
}

export interface ResumeScreening {
  id: string
  job_spec_id: string
  candidate_name: string
  resume_url: string
  resume_hash: string
  score: number
  reason: string
  eligibility: 'Eligible' | 'Partially Eligible' | 'Not Eligible'
  analysis?: ResumeAnalysis | null
  created_at: string
}

export interface ParsedResume {
  candidate_name: string
  email: string
  skills: string[]
  experiences: { company: string; role: string; duration: string; highlights: string[] }[]
  projects: { name: string; description: string; tech: string[]; url: string }[]
  education: string[]
  github_urls: string[]
}

export interface GitHubRepo {
  url: string
  name: string
  description: string
  language: string
  stars: number
  pushed_at: string
  verified: boolean
}

export interface ScoreBreakdown {
  category: string
  points: number
  max: number
  note: string
}

export interface RequirementMatch {
  requirement: string
  type: 'Required' | 'Nice-to-have' | 'Experience' | 'Education'
  verdict: 'Strong' | 'Partial' | 'Missing'
  evidence: string
}

export interface ResumeAnalysis {
  parsed_resume: ParsedResume
  github_repos: GitHubRepo[]
  score_breakdown: ScoreBreakdown[]
  requirement_matches: RequirementMatch[]
}

export interface ParsedSpec {
  title: string
  required_skills: string[]
  nice_to_have: string[]
  years_exp: string
  education: string
  work_type: string
  employment_type: string
  location: string
}

export interface ScreeningResult {
  candidate_name: string
  score: number
  reason: string
  eligibility: 'Eligible' | 'Partially Eligible' | 'Not Eligible'
  score_breakdown: ScoreBreakdown[]
  requirement_matches: RequirementMatch[]
}
