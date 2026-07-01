import { NextRequest, NextResponse } from 'next/server'
import { parseJD } from '../../lib/gemini'
import { supabase } from '../../lib/supabase'

export async function POST(req: NextRequest) {
  const { jd_text } = await req.json()

  if (!jd_text?.trim()) {
    return NextResponse.json({ error: 'jd_text is required' }, { status: 400 })
  }

  const spec = await parseJD(jd_text)

  const { data, error } = await supabase
    .from('job_specs')
    .insert({ ...spec, raw_jd: jd_text })
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data)
}
