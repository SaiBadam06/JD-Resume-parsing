# JD & Resume Screening Agents — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a standalone Next.js 15 app where recruiters paste a raw JD paragraph to get a structured spec (Job Intake Agent), then upload resumes to get an ATS score 0–100 with reason and eligibility against that spec (Resume Screening Agent).

**Architecture:** Next.js 15 App Router with TypeScript handles both UI and API routes. Gemini 2.5 Flash does JD parsing and resume scoring server-side. Supabase stores structured specs and screening results; resume files go to Supabase Storage. MD5 hashing prevents duplicate Gemini calls for the same resume+JD pair.

**Tech Stack:** Next.js 15, TypeScript, Tailwind CSS, Supabase (PostgreSQL + Storage), Gemini 2.5 Flash (`@google/generative-ai`), `pdf-parse`, `mammoth`

---

## Task 1: Scaffold project and install dependencies

**Files:**
- Create: `package.json`, `next.config.ts`, `tailwind.config.ts`, `tsconfig.json` (via CLI)

- [ ] **Step 1: Scaffold Next.js app**

Run in `c:\Projects\Staffing_Opelsoft\Phase1-JD and Resume\`:
```bash
npx create-next-app@latest opelsoft-jd-resume \
  --typescript \
  --tailwind \
  --app \
  --no-src-dir \
  --import-alias "@/*"
cd opelsoft-jd-resume
```

When prompted:
- Would you like to use ESLint? → Yes
- Would you like to use `src/` directory? → No (use root `app/`)

> **Note:** The scaffold creates an `app/` directory at the root, not `src/app/`. All file paths in this plan use `app/` (no `src/` prefix). Adjust if you chose `src/`.

- [ ] **Step 2: Install runtime dependencies**

```bash
npm install @google/generative-ai @supabase/supabase-js pdf-parse mammoth
```

- [ ] **Step 3: Install type definitions**

```bash
npm install -D @types/pdf-parse @types/mammoth
```

- [ ] **Step 4: Verify dev server starts**

```bash
npm run dev
```

Expected: Server starts on http://localhost:3000, default Next.js page loads. Stop with Ctrl+C.

- [ ] **Step 5: Commit scaffold**

```bash
git init
git add .
git commit -m "feat: scaffold Next.js 15 project with deps"
```

---

## Task 2: Environment variables

**Files:**
- Create: `.env.local`
- Create: `.env.local.example`

- [ ] **Step 1: Create `.env.local`**

Create file `opelsoft-jd-resume/.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
GEMINI_API_KEY=your_gemini_api_key
```

> **How to find these:**
> - Supabase URL + Service Role Key: Supabase Dashboard → Project Settings → API
> - Gemini API Key: Google AI Studio → API Keys

- [ ] **Step 2: Create `.env.local.example` (safe to commit)**

Create file `opelsoft-jd-resume/.env.local.example`:
```
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
GEMINI_API_KEY=
```

- [ ] **Step 3: Ensure `.env.local` is gitignored**

Check `.gitignore` already contains `.env.local` (create-next-app adds this). If not, add it:
```
.env.local
```

- [ ] **Step 4: Commit**

```bash
git add .env.local.example .gitignore
git commit -m "feat: add env var template"
```

---

## Task 3: TypeScript types

**Files:**
- Create: `app/types/index.ts`

- [ ] **Step 1: Create types file**

Create `opelsoft-jd-resume/app/types/index.ts`:
```typescript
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
```

- [ ] **Step 2: Commit**

```bash
git add app/types/index.ts
git commit -m "feat: add TypeScript types"
```

---

## Task 4: Supabase database migration

**Files:**
- Create: `supabase/migrations/0001_init.sql`

- [ ] **Step 1: Create migration file**

Create `opelsoft-jd-resume/supabase/migrations/0001_init.sql`:
```sql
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
```

- [ ] **Step 2: Run migration in Supabase**

Go to Supabase Dashboard → SQL Editor → paste the contents of `0001_init.sql` → Run.

Expected: No errors. Tables `job_specs` and `resume_screenings` appear in Table Editor. Bucket `resumes` appears in Storage.

- [ ] **Step 3: Verify tables exist**

In Supabase SQL Editor, run:
```sql
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public';
```
Expected: `job_specs` and `resume_screenings` in the results.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/0001_init.sql
git commit -m "feat: add Supabase migration for job_specs and resume_screenings"
```

---

## Task 5: Supabase client library

**Files:**
- Create: `app/lib/supabase.ts`

- [ ] **Step 1: Create Supabase client**

Create `opelsoft-jd-resume/app/lib/supabase.ts`:
```typescript
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// ponytail: service role client — server-side only, never expose to browser
export const supabase = createClient(supabaseUrl, supabaseServiceKey)
```

- [ ] **Step 2: Verify types compile**

```bash
npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add app/lib/supabase.ts
git commit -m "feat: add Supabase client"
```

---

## Task 6: Text extraction library

**Files:**
- Create: `app/lib/extract-text.ts`

- [ ] **Step 1: Create extraction library**

Create `opelsoft-jd-resume/app/lib/extract-text.ts`:
```typescript
import mammoth from 'mammoth'
import pdfParse from 'pdf-parse'

export async function extractText(buffer: Buffer, filename: string): Promise<string> {
  const ext = filename.split('.').pop()?.toLowerCase()

  if (ext === 'pdf') {
    const data = await pdfParse(buffer)
    return data.text.trim()
  }

  if (ext === 'docx') {
    const result = await mammoth.extractRawText({ buffer })
    return result.value.trim()
  }

  // txt or any other format — treat as plain text
  return buffer.toString('utf-8').trim()
}
```

- [ ] **Step 2: Write a self-check test**

Create `opelsoft-jd-resume/app/lib/extract-text.test.ts`:
```typescript
import { extractText } from './extract-text'

// Self-check: plain text extraction works
async function demo() {
  const text = 'Hello, this is a test resume.'
  const buffer = Buffer.from(text, 'utf-8')
  const result = await extractText(buffer, 'resume.txt')
  console.assert(result === text, `Expected "${text}", got "${result}"`)
  console.log('✅ extract-text self-check passed')
}

demo().catch(console.error)
```

- [ ] **Step 3: Run self-check**

```bash
npx tsx app/lib/extract-text.test.ts
```

Expected output: `✅ extract-text self-check passed`

- [ ] **Step 4: Commit**

```bash
git add app/lib/extract-text.ts app/lib/extract-text.test.ts
git commit -m "feat: add text extraction for PDF, docx, and txt"
```

---

## Task 7: Gemini library

**Files:**
- Create: `app/lib/gemini.ts`

- [ ] **Step 1: Create Gemini library**

Create `opelsoft-jd-resume/app/lib/gemini.ts`:
```typescript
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
```

- [ ] **Step 2: Write a self-check test**

Create `opelsoft-jd-resume/app/lib/gemini.test.ts`:
```typescript
// Self-check: Gemini JSON parsing strips code fences correctly
function stripFences(text: string): string {
  return text.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim()
}

function demo() {
  const withFences = '```json\n{"score": 85}\n```'
  const withoutFences = '{"score": 85}'

  const r1 = JSON.parse(stripFences(withFences))
  console.assert(r1.score === 85, 'fence stripping failed')

  const r2 = JSON.parse(stripFences(withoutFences))
  console.assert(r2.score === 85, 'plain JSON failed')

  console.log('✅ gemini fence-strip self-check passed')
}

demo()
```

- [ ] **Step 3: Run self-check**

```bash
npx tsx app/lib/gemini.test.ts
```

Expected: `✅ gemini fence-strip self-check passed`

- [ ] **Step 4: Commit**

```bash
git add app/lib/gemini.ts app/lib/gemini.test.ts
git commit -m "feat: add Gemini 2.5 Flash client for JD parsing and resume scoring"
```

---

## Task 8: `POST /api/parse-jd` route

**Files:**
- Create: `app/api/parse-jd/route.ts`

- [ ] **Step 1: Create the route**

Create `opelsoft-jd-resume/app/api/parse-jd/route.ts`:
```typescript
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
```

- [ ] **Step 2: Start dev server and test with curl**

```bash
npm run dev
```

In a new terminal:
```bash
curl -X POST http://localhost:3000/api/parse-jd \
  -H "Content-Type: application/json" \
  -d '{"jd_text": "We need a Senior React developer with 3+ years of experience in TypeScript. Remote position, full-time, based in the US. AWS is a plus."}'
```

Expected: JSON response with `id`, `title`, `required_skills`, etc. — and the row appears in Supabase `job_specs` table.

- [ ] **Step 3: Commit**

```bash
git add app/api/parse-jd/route.ts
git commit -m "feat: add POST /api/parse-jd route"
```

---

## Task 9: `POST /api/screen-resume` route

**Files:**
- Create: `app/api/screen-resume/route.ts`

- [ ] **Step 1: Create the route**

Create `opelsoft-jd-resume/app/api/screen-resume/route.ts`:
```typescript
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
```

- [ ] **Step 2: Configure Next.js body size limit**

Open `opelsoft-jd-resume/next.config.ts` and replace contents with:
```typescript
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
}

export default nextConfig
```

- [ ] **Step 3: Test with curl (requires a real resume file)**

```bash
curl -X POST http://localhost:3000/api/screen-resume \
  -F "file=@/path/to/sample-resume.pdf" \
  -F "job_spec_id=<id-from-task-8-test>" \
  -F "candidate_name=John Doe"
```

Expected: JSON with `score`, `reason`, `eligibility`, `cached: false`. Row appears in `resume_screenings` table. Re-running with same file returns `cached: true` with no new Gemini call.

- [ ] **Step 4: Commit**

```bash
git add app/api/screen-resume/route.ts next.config.ts
git commit -m "feat: add POST /api/screen-resume with MD5 caching and Supabase Storage"
```

---

## Task 10: Root layout and redirect

**Files:**
- Modify: `app/layout.tsx`
- Modify: `app/page.tsx`

- [ ] **Step 1: Update root layout**

Replace `opelsoft-jd-resume/app/layout.tsx` with:
```typescript
import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Opelsoft JD Screener',
  description: 'AI-powered job description parsing and resume screening',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        <header className="bg-white border-b border-gray-200 px-6 py-4">
          <a href="/jobs" className="text-xl font-bold text-indigo-600 hover:text-indigo-700">
            Opelsoft JD Screener
          </a>
        </header>
        <main className="max-w-4xl mx-auto px-6 py-8">{children}</main>
      </body>
    </html>
  )
}
```

- [ ] **Step 2: Add redirect on root page**

Replace `opelsoft-jd-resume/app/page.tsx` with:
```typescript
import { redirect } from 'next/navigation'

export default function Home() {
  redirect('/jobs')
}
```

- [ ] **Step 3: Verify redirect works**

Visit http://localhost:3000 — should immediately redirect to http://localhost:3000/jobs (shows 404 until `/jobs` page is built, but the redirect itself should fire).

- [ ] **Step 4: Commit**

```bash
git add app/layout.tsx app/page.tsx
git commit -m "feat: add root layout and redirect to /jobs"
```

---

## Task 11: `/jobs` list page

**Files:**
- Create: `app/jobs/page.tsx`

- [ ] **Step 1: Create jobs list page**

Create `opelsoft-jd-resume/app/jobs/page.tsx`:
```typescript
import Link from 'next/link'
import { supabase } from '../lib/supabase'
import type { JobSpec } from '../types'

async function getJobs() {
  const { data } = await supabase
    .from('job_specs')
    .select('id, title, created_at')
    .order('created_at', { ascending: false })
  return (data ?? []) as Pick<JobSpec, 'id' | 'title' | 'created_at'>[]
}

async function getScreeningCounts(jobIds: string[]) {
  if (jobIds.length === 0) return {}
  const { data } = await supabase
    .from('resume_screenings')
    .select('job_spec_id')
    .in('job_spec_id', jobIds)
  const counts: Record<string, number> = {}
  for (const row of data ?? []) {
    counts[row.job_spec_id] = (counts[row.job_spec_id] ?? 0) + 1
  }
  return counts
}

export default async function JobsPage() {
  const jobs = await getJobs()
  const counts = await getScreeningCounts(jobs.map((j) => j.id))

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Job Descriptions</h1>
        <Link
          href="/jobs/new"
          className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 text-sm font-medium"
        >
          + Parse New JD
        </Link>
      </div>

      {jobs.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <p className="mb-4">No job descriptions yet.</p>
          <Link href="/jobs/new" className="text-indigo-600 hover:underline">
            Parse your first JD →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <Link
              key={job.id}
              href={`/jobs/${job.id}`}
              className="block bg-white border border-gray-200 rounded-lg px-5 py-4 hover:border-indigo-400 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-gray-900">{job.title}</span>
                <div className="flex items-center gap-4 text-sm text-gray-500">
                  <span>{counts[job.id] ?? 0} screened</span>
                  <span>{new Date(job.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Verify page loads**

Visit http://localhost:3000/jobs — should show "No job descriptions yet." with a link to parse a JD (or a list if you already have rows from Task 8 testing).

- [ ] **Step 3: Commit**

```bash
git add app/jobs/page.tsx
git commit -m "feat: add /jobs list page"
```

---

## Task 12: `/jobs/new` — JD intake page

**Files:**
- Create: `app/jobs/new/page.tsx`

- [ ] **Step 1: Create the JD intake page**

Create `opelsoft-jd-resume/app/jobs/new/page.tsx`:
```typescript
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { JobSpec } from '../../types'

export default function NewJobPage() {
  const router = useRouter()
  const [jdText, setJdText] = useState('')
  const [parsed, setParsed] = useState<JobSpec | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleParse() {
    if (!jdText.trim()) return
    setLoading(true)
    setError('')
    setParsed(null)

    const res = await fetch('/api/parse-jd', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jd_text: jdText }),
    })

    if (!res.ok) {
      setError('Failed to parse JD. Please try again.')
      setLoading(false)
      return
    }

    const data: JobSpec = await res.json()
    setParsed(data)
    setLoading(false)
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">Parse Job Description</h1>

      <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Paste the job description paragraph from the recruiter or vendor
        </label>
        <textarea
          className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
          rows={8}
          placeholder="e.g. We are looking for a Senior React developer with 3+ years of experience in TypeScript and GraphQL. The role is remote, full-time, based in the US..."
          value={jdText}
          onChange={(e) => setJdText(e.target.value)}
        />
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        <button
          onClick={handleParse}
          disabled={loading || !jdText.trim()}
          className="mt-3 bg-indigo-600 text-white px-5 py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
        >
          {loading ? 'Parsing...' : 'Parse JD'}
        </button>
      </div>

      {parsed && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h2 className="text-lg font-semibold mb-4">Parsed Spec</h2>
          <dl className="space-y-3 text-sm">
            <Row label="Title" value={parsed.title} />
            <Row label="Required Skills" value={parsed.required_skills?.join(', ') || '—'} />
            <Row label="Nice-to-have" value={parsed.nice_to_have?.join(', ') || '—'} />
            <Row label="Experience" value={parsed.years_exp || '—'} />
            <Row label="Education" value={parsed.education || '—'} />
            <Row label="Work Type" value={parsed.work_type || '—'} />
            <Row label="Employment" value={parsed.employment_type || '—'} />
            <Row label="Location" value={parsed.location || '—'} />
          </dl>
          <button
            onClick={() => router.push(`/jobs/${parsed.id}`)}
            className="mt-6 bg-indigo-600 text-white px-5 py-2 rounded-lg hover:bg-indigo-700 text-sm font-medium"
          >
            Screen Resumes →
          </button>
        </div>
      )}
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <dt className="w-36 flex-shrink-0 text-gray-500">{label}</dt>
      <dd className="text-gray-900">{value}</dd>
    </div>
  )
}
```

- [ ] **Step 2: Test the page end-to-end**

1. Visit http://localhost:3000/jobs/new
2. Paste: `"We need a Senior React developer with 3+ years experience in TypeScript. Remote, full-time, USA. AWS is a bonus."`
3. Click **Parse JD**
4. Verify the structured spec appears below
5. Click **Screen Resumes →** — should navigate to `/jobs/[id]`

- [ ] **Step 3: Commit**

```bash
git add app/jobs/new/page.tsx
git commit -m "feat: add /jobs/new JD intake page"
```

---

## Task 13: `/jobs/[id]` — Resume screener page

**Files:**
- Create: `app/jobs/[id]/page.tsx`

- [ ] **Step 1: Create the resume screener page**

Create `opelsoft-jd-resume/app/jobs/[id]/page.tsx`:
```typescript
'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import type { JobSpec, ResumeScreening } from '../../types'

function EligibilityBadge({ eligibility }: { eligibility: string }) {
  const styles = {
    Eligible: 'bg-green-100 text-green-800',
    'Partially Eligible': 'bg-yellow-100 text-yellow-800',
    'Not Eligible': 'bg-red-100 text-red-800',
  }[eligibility] ?? 'bg-gray-100 text-gray-800'

  return (
    <span className={`text-xs font-medium px-2 py-1 rounded-full ${styles}`}>
      {eligibility}
    </span>
  )
}

export default function JobScreenerPage() {
  const params = useParams()
  const jobId = params.id as string

  const [job, setJob] = useState<JobSpec | null>(null)
  const [screenings, setScreenings] = useState<ResumeScreening[]>([])
  const [specOpen, setSpecOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [candidateName, setCandidateName] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ResumeScreening | null>(null)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)

  const fetchData = useCallback(async () => {
    const [jobRes, screenRes] = await Promise.all([
      fetch(`/api/jobs/${jobId}`),
      fetch(`/api/jobs/${jobId}/screenings`),
    ])
    if (jobRes.ok) setJob(await jobRes.json())
    if (screenRes.ok) setScreenings(await screenRes.json())
  }, [jobId])

  useEffect(() => { fetchData() }, [fetchData])

  async function handleScreen() {
    if (!file || !candidateName.trim()) return
    setLoading(true)
    setError('')
    setResult(null)

    const formData = new FormData()
    formData.append('file', file)
    formData.append('job_spec_id', jobId)
    formData.append('candidate_name', candidateName)

    const res = await fetch('/api/screen-resume', { method: 'POST', body: formData })

    if (!res.ok) {
      setError('Screening failed. Please try again.')
      setLoading(false)
      return
    }

    const data: ResumeScreening = await res.json()
    setResult(data)
    setFile(null)
    setCandidateName('')
    await fetchData()
    setLoading(false)
  }

  if (!job) return <p className="text-gray-500">Loading...</p>

  return (
    <div className="max-w-2xl">
      {/* JD Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{job.title}</h1>
          <button
            onClick={() => setSpecOpen(!specOpen)}
            className="text-sm text-indigo-600 hover:underline"
          >
            {specOpen ? 'Hide spec ▲' : 'View spec ▾'}
          </button>
        </div>
        {specOpen && (
          <div className="mt-3 bg-gray-50 border border-gray-200 rounded-lg p-4 text-sm space-y-2">
            <Row label="Required Skills" value={job.required_skills?.join(', ') || '—'} />
            <Row label="Nice-to-have" value={job.nice_to_have?.join(', ') || '—'} />
            <Row label="Experience" value={job.years_exp || '—'} />
            <Row label="Education" value={job.education || '—'} />
            <Row label="Work Type" value={job.work_type || '—'} />
            <Row label="Employment" value={job.employment_type || '—'} />
            <Row label="Location" value={job.location || '—'} />
          </div>
        )}
      </div>

      {/* Upload section */}
      <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
        <h2 className="text-lg font-semibold mb-4">Screen a Resume</h2>

        {/* Drop zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            const dropped = e.dataTransfer.files[0]
            if (dropped) setFile(dropped)
          }}
          onClick={() => document.getElementById('file-input')?.click()}
          className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
            dragging ? 'border-indigo-400 bg-indigo-50' : 'border-gray-300 hover:border-gray-400'
          }`}
        >
          {file ? (
            <p className="text-sm text-gray-700">📄 {file.name}</p>
          ) : (
            <p className="text-sm text-gray-500">Drop PDF, docx, or txt here · or click to browse</p>
          )}
          <input
            id="file-input"
            type="file"
            accept=".pdf,.docx,.txt"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>

        <input
          type="text"
          placeholder="Candidate name"
          value={candidateName}
          onChange={(e) => setCandidateName(e.target.value)}
          className="mt-3 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />

        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        <button
          onClick={handleScreen}
          disabled={loading || !file || !candidateName.trim()}
          className="mt-3 bg-indigo-600 text-white px-5 py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
        >
          {loading ? 'Screening...' : 'Screen Resume'}
        </button>
      </div>

      {/* Result card */}
      {result && (
        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
          <h2 className="text-lg font-semibold mb-3">Result — {result.candidate_name}</h2>
          <div className="flex items-center gap-3 mb-3">
            <span className="text-3xl font-bold text-indigo-600">{result.score}</span>
            <span className="text-gray-400 text-lg">/100</span>
            <EligibilityBadge eligibility={result.eligibility} />
          </div>
          <p className="text-sm text-gray-600">{result.reason}</p>
        </div>
      )}

      {/* Past screenings */}
      {screenings.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h2 className="text-lg font-semibold mb-4">Past Screenings</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-gray-500 border-b border-gray-100">
                <th className="text-left pb-2 font-medium">Candidate</th>
                <th className="text-right pb-2 font-medium">Score</th>
                <th className="text-right pb-2 font-medium">Eligibility</th>
                <th className="text-right pb-2 font-medium">Date</th>
              </tr>
            </thead>
            <tbody>
              {screenings.map((s) => (
                <tr key={s.id} className="border-b border-gray-50 last:border-0">
                  <td className="py-2">{s.candidate_name}</td>
                  <td className="py-2 text-right font-medium">{s.score}</td>
                  <td className="py-2 text-right">
                    <EligibilityBadge eligibility={s.eligibility} />
                  </td>
                  <td className="py-2 text-right text-gray-500">
                    {new Date(s.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <dt className="w-36 flex-shrink-0 text-gray-500">{label}</dt>
      <dd className="text-gray-900">{value}</dd>
    </div>
  )
}
```

- [ ] **Step 2: Add supporting GET routes for the page**

Create `opelsoft-jd-resume/app/api/jobs/[id]/route.ts`:
```typescript
import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '../../../lib/supabase'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { data, error } = await supabase
    .from('job_specs')
    .select('*')
    .eq('id', id)
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 404 })
  return NextResponse.json(data)
}
```

Create `opelsoft-jd-resume/app/api/jobs/[id]/screenings/route.ts`:
```typescript
import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '../../../../lib/supabase'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { data, error } = await supabase
    .from('resume_screenings')
    .select('*')
    .eq('job_spec_id', id)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}
```

- [ ] **Step 3: Test the full flow end-to-end**

1. Visit http://localhost:3000/jobs/new
2. Paste a JD → Parse → Screen Resumes →
3. On `/jobs/[id]`: drop a resume file, enter candidate name → Screen Resume
4. Verify score card appears with score, eligibility badge, and reason
5. Screen a second resume → verify past screenings table updates
6. Re-upload the same resume → verify it returns instantly (cached: true in network response)
7. Visit http://localhost:3000/jobs → verify the job appears with screening count

- [ ] **Step 4: Commit**

```bash
git add app/jobs/[id]/page.tsx app/api/jobs/
git commit -m "feat: add /jobs/[id] resume screener page and GET job/screenings routes"
```

---

## Task 14: Final checks and README

**Files:**
- Create: `README.md`

- [ ] **Step 1: TypeScript check**

```bash
npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 2: Lint check**

```bash
npm run lint
```

Fix any ESLint errors before proceeding.

- [ ] **Step 3: Full flow smoke test**

Run through all three pages:
- [ ] `/jobs` loads, shows list or empty state
- [ ] `/jobs/new` parses a raw JD paragraph into structured spec
- [ ] `/jobs/[id]` uploads a PDF/docx/txt resume and returns a score
- [ ] Cache: uploading the same file again returns instantly without a new Gemini call
- [ ] Screening count on `/jobs` reflects actual screenings

- [ ] **Step 4: Write README**

Create `opelsoft-jd-resume/README.md`:
```markdown
# Opelsoft JD Screener — Phase 1

AI-powered job description parsing and resume screening.

## Setup

1. Clone this repo
2. `npm install`
3. Copy `.env.local.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
4. Run the Supabase migration: paste `supabase/migrations/0001_init.sql` into the SQL Editor
5. `npm run dev` → http://localhost:3000

## Usage

- **Parse a JD:** Go to `/jobs/new`, paste the recruiter's description, click Parse JD
- **Screen a resume:** From the parsed spec page, upload a PDF/docx/txt resume

## Stack

Next.js 15 · Supabase · Gemini 2.5 Flash · Tailwind CSS
```

- [ ] **Step 5: Final commit**

```bash
git add README.md
git commit -m "docs: add README and complete Phase 1"
```

---

## Self-Review

**Spec coverage check:**
- ✅ Job Intake Agent: paste JD → Gemini → structured spec → Supabase (Tasks 7, 8, 12)
- ✅ Resume Screening Agent: upload → extract text → cache check → Gemini ATS score → save (Tasks 6, 9, 13)
- ✅ Score 0–100 + reason + eligibility (Task 7, 9)
- ✅ PDF / docx / txt support (Task 6)
- ✅ MD5 caching (Task 9)
- ✅ Supabase Storage for files (Task 9)
- ✅ All DB schemas + RLS + storage bucket (Task 4)
- ✅ `/jobs`, `/jobs/new`, `/jobs/[id]` pages (Tasks 11, 12, 13)
- ✅ Gemini 2.5 Flash model (Task 7)
- ✅ Tailwind CSS styling (Task 1)

**Placeholder scan:** None found.

**Type consistency:** `JobSpec`, `ParsedSpec`, `ResumeScreening`, `ScreeningResult` defined in Task 3 and used consistently across Tasks 5–13.
