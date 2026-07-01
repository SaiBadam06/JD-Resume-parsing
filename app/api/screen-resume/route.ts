import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { extractText } from '../../lib/extract-text'
import { scoreResume } from '../../lib/gemini'
import { supabase } from '../../lib/supabase'
import type { JobSpec, ParsedSpec } from '../../types'

export async function POST(req: NextRequest) {
  const formData = await req.formData()
  const file = formData.get('file') as File | null
  const job_spec_id = formData.get('job_spec_id') as string | null
  const candidate_name = (formData.get('candidate_name') as string) || 'Unknown'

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

  if (cached) {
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

  // Extract text from resume
  const resumeText = await extractText(buffer, file.name)

  // Build spec object for Gemini (omit DB-only fields)
  const spec: ParsedSpec = {
    title: (jobSpec as JobSpec).title,
    required_skills: (jobSpec as JobSpec).required_skills,
    nice_to_have: (jobSpec as JobSpec).nice_to_have,
    years_exp: (jobSpec as JobSpec).years_exp,
    education: (jobSpec as JobSpec).education,
    work_type: (jobSpec as JobSpec).work_type,
    employment_type: (jobSpec as JobSpec).employment_type,
    location: (jobSpec as JobSpec).location,
  }

  // Score resume
  const result = await scoreResume(spec, resumeText)

  // Upload file to Supabase Storage
  const ext = file.name.split('.').pop() || 'bin'
  const storagePath = `${job_spec_id}/${resume_hash}.${ext}`
  const { error: uploadError } = await supabase.storage
    .from('resumes')
    .upload(storagePath, buffer, { contentType: file.type, upsert: true })

  const resume_url = uploadError
    ? ''
    : supabase.storage.from('resumes').getPublicUrl(storagePath).data.publicUrl

  // Save screening result
  const { data: saved, error: saveError } = await supabase
    .from('resume_screenings')
    .insert({
      job_spec_id,
      candidate_name,
      resume_url,
      resume_hash,
      score: result.score,
      reason: result.reason,
      eligibility: result.eligibility,
    })
    .select()
    .single()

  if (saveError) {
    return NextResponse.json({ error: saveError.message }, { status: 500 })
  }

  return NextResponse.json({ ...saved, cached: false })
}
