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
  created_at: string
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
  score: number
  reason: string
  eligibility: 'Eligible' | 'Partially Eligible' | 'Not Eligible'
}
