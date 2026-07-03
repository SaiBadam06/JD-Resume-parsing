import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { extractText } from '../../lib/extract-text'
import { parseResume, scoreResume } from '../../lib/gemini'
import { fetchGithubRepos } from '../../lib/github'
import { supabase } from '../../lib/supabase'
import type { ParsedSpec, ResumeAnalysis } from '../../types'

export async function POST(req: NextRequest) {
  const formData = await req.formData()
  const file = formData.get('file') as File | null
  const job_spec_id = formData.get('job_spec_id') as string | null

  if (!file || !job_spec_id) {
    return NextResponse.json({ error: 'file and job_spec_id are required' }, { status: 400 })
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  const resume_hash = createHash('md5').update(buffer).digest('hex')

  // Cache check
  const { data: cached } = await supabase
    .from('resume_screenings')
    .select('*')
    .eq('job_spec_id', job_spec_id)
    .eq('resume_hash', resume_hash)
    .single()

  // Rows from before structured parsing lack analysis — fall through and re-screen those
  if (cached?.analysis) {
    return NextResponse.json({ ...cached, cached: true })
  }

  // Fetch job spec
  const { data: jobSpec, error: specError } = await supabase
    .from('job_specs')
    .select('*')
    .eq('id', job_spec_id)
    .single()

  if (specError || !jobSpec) {
    return NextResponse.json({ error: 'Job spec not found' }, { status: 404 })
  }

  let resumeText: string
  try {
    resumeText = await extractText(buffer, file.name)
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 422 })
  }

  const { title, required_skills, nice_to_have, years_exp, education, work_type, employment_type, location } =
    jobSpec as ParsedSpec
  const spec: ParsedSpec = { title, required_skills, nice_to_have, years_exp, education, work_type, employment_type, location }

  // Parse resume → verify GitHub links → score with all evidence
  const parsed = await parseResume(resumeText)
  const github_repos = await fetchGithubRepos(resumeText, parsed.github_urls)
  const result = await scoreResume(spec, resumeText, parsed, github_repos)
  const analysis: ResumeAnalysis = {
    parsed_resume: parsed,
    github_repos,
    score_breakdown: result.score_breakdown ?? [],
    requirement_matches: result.requirement_matches ?? [],
  }

  // Upload file to Supabase Storage
  const ext = file.name.split('.').pop() || 'bin'
  const storagePath = `${job_spec_id}/${resume_hash}.${ext}`
  const { error: uploadError } = await supabase.storage
    .from('resumes')
    .upload(storagePath, buffer, { contentType: file.type, upsert: true })

  const resume_url = uploadError
    ? ''
    : supabase.storage.from('resumes').getPublicUrl(storagePath).data.publicUrl

  // Save screening result (update in place when upgrading a pre-analysis cached row)
  const row = {
    job_spec_id,
    candidate_name: result.candidate_name,
    resume_url,
    resume_hash,
    score: result.score,
    reason: result.reason,
    eligibility: result.eligibility,
    analysis,
  }
  const { data: saved, error: saveError } = cached
    ? await supabase.from('resume_screenings').update(row).eq('id', cached.id).select().single()
    : await supabase.from('resume_screenings').insert(row).select().single()

  if (saveError) {
    return NextResponse.json({ error: saveError.message }, { status: 500 })
  }

  return NextResponse.json({ ...saved, cached: false })
}
