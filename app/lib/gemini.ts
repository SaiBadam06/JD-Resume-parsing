import { GoogleGenerativeAI } from '@google/generative-ai'
import type { GitHubRepo, ParsedResume, ParsedSpec, ScreeningResult } from '../types'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)
const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })

const stripFences = (s: string) => s.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim()

export async function parseJD(jdText: string): Promise<ParsedSpec> {
  const prompt = `Extract a structured ATS spec from this job description.
Be thorough: capture EVERY concrete skill, tool, and technology the JD asks for.
- "required_skills": hard requirements ("must have", "required", "strong experience in", or listed as core responsibilities).
- "nice_to_have": preferred/bonus/plus items ("nice to have", "a plus", "preferred", "familiarity with").
Split each skill into its own atomic entry (e.g. "React", "TypeScript", "GraphQL" — never "React/TypeScript/GraphQL" as one string). Do not invent skills the JD does not mention.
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

  return JSON.parse(stripFences(text)) as ParsedSpec
}

export async function parseResume(resumeText: string): Promise<ParsedResume> {
  const prompt = `Extract structured data from this resume.
Be exhaustive and verbatim: include EVERY job/internship in "experiences" and EVERY project in "projects", even ones mentioned only briefly. Do NOT invent anything that is not in the text.
Return ONLY valid JSON with no markdown, no code blocks, no explanation:
{
  "candidate_name": string,
  "email": string,
  "skills": string[],
  "experiences": [{ "company": string, "role": string, "duration": string, "highlights": string[] }],
  "projects": [{ "name": string, "description": string, "tech": string[], "url": string }],
  "education": string[],
  "github_urls": string[]
}
"github_urls" must list every github.com link found anywhere in the resume (profile or repo links). Use "" or [] for anything absent.

Resume Text:
${resumeText}`

  const result = await model.generateContent(prompt)
  return JSON.parse(stripFences(result.response.text().trim())) as ParsedResume
}

export async function scoreResume(
  spec: ParsedSpec,
  resumeText: string,
  parsed: ParsedResume,
  githubRepos: GitHubRepo[]
): Promise<ScreeningResult> {
  const prompt = `You are an ATS (Applicant Tracking System).
Score this candidate against the job spec using the structured resume parse and the GitHub data below.
GitHub repos were fetched live from the GitHub API. Repos with "verified": false could not be found — treat those as unproven claims. Verified repos with relevant tech, real activity (recent pushed_at), or stars are positive evidence.

Job Spec:
${JSON.stringify(spec, null, 2)}

Parsed Resume:
${JSON.stringify(parsed, null, 2)}

GitHub Repos:
${JSON.stringify(githubRepos, null, 2)}

Raw Resume Text (fallback reference in case the parse missed something):
${resumeText}

First build a requirement match matrix: check EVERY required skill and EVERY nice-to-have from the spec against the resume, plus one row for the years-of-experience requirement and one for education. For each, give a verdict and cite the specific evidence (quote the resume phrase, project, or role that supports it — or say where it's missing).
- "Strong": resume clearly demonstrates it (used it in a role/project, explicit years).
- "Partial": adjacent/related evidence, or claimed but unproven (e.g. only listed in a skills line with no supporting work).
- "Missing": no evidence at all.
GitHub repos are supporting evidence only — use them to upgrade a Partial to Strong when a verified repo proves a skill; do not give GitHub its own score weight.

Then compute the score from the matrix: required "Strong" requirements are the heaviest weight, nice-to-have and experience/education fit contribute less. A candidate missing many required skills cannot score high regardless of extras.

Return ONLY valid JSON with no markdown, no code blocks, no explanation:
{
  "candidate_name": "<full name from the resume, or 'Unknown' if not found>",
  "score": <integer 0-100>,
  "reason": "<2-4 sentence explanation grounded in the matrix — name the key matched and missing requirements>",
  "eligibility": "Eligible" | "Partially Eligible" | "Not Eligible",
  "requirement_matches": [
    { "requirement": "<skill or requirement text>", "type": "Required" | "Nice-to-have" | "Experience" | "Education", "verdict": "Strong" | "Partial" | "Missing", "evidence": "<quote/where found, or why missing>" }
  ],
  "score_breakdown": [
    { "category": "Required skills", "points": <int>, "max": 55, "note": "<X of Y required matched>" },
    { "category": "Experience", "points": <int>, "max": 25, "note": "<how work history fits the role and years required>" },
    { "category": "Education", "points": <int>, "max": 10, "note": "<education fit>" },
    { "category": "Nice-to-have", "points": <int>, "max": 10, "note": "<which extras matched>" }
  ]
}
Include one requirement_matches row for every required skill and every nice-to-have in the spec — do not skip any.
"score" MUST equal the sum of the breakdown points.
Eligibility rules: score >= 70 → "Eligible", 40–69 → "Partially Eligible", < 40 → "Not Eligible".`

  const result = await model.generateContent(prompt)
  return JSON.parse(stripFences(result.response.text().trim())) as ScreeningResult
}
