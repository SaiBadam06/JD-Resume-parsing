import { GoogleGenerativeAI } from '@google/generative-ai'
import type { ParsedSpec, ScreeningResult } from '../types'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)
const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })

export async function parseJD(jdText: string): Promise<ParsedSpec> {
  const prompt = `Extract a structured ATS spec from this job description.
Return ONLY valid JSON with no markdown, no code blocks, no explanation.
Required format:
{
  "title": string,
  "required_skills": string[],
  "nice_to_have": string[],
  "years_exp": string,
  "education": string,
  "work_type": "Remote" | "Hybrid" | "Onsite" | "",
  "employment_type": "Full-time" | "Contract" | "Part-time" | "",
  "location": string
}

Job Description:
${jdText}`

  const result = await model.generateContent(prompt)
  const text = result.response.text().trim()

  // Strip markdown code fences if Gemini wraps the JSON
  const clean = text.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim()
  return JSON.parse(clean) as ParsedSpec
}

export async function scoreResume(spec: ParsedSpec, resumeText: string): Promise<ScreeningResult> {
  const prompt = `You are an ATS (Applicant Tracking System).
Score this resume against the job spec below.

Job Spec:
${JSON.stringify(spec, null, 2)}

Resume Text:
${resumeText}

Return ONLY valid JSON with no markdown, no code blocks, no explanation:
{
  "score": <integer 0-100>,
  "reason": "<2-3 sentence explanation of the score>",
  "eligibility": "Eligible" | "Partially Eligible" | "Not Eligible"
}
Eligibility rules: score >= 70 → "Eligible", 40–69 → "Partially Eligible", < 40 → "Not Eligible".`

  const result = await model.generateContent(prompt)
  const text = result.response.text().trim()
  const clean = text.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim()
  return JSON.parse(clean) as ScreeningResult
}
