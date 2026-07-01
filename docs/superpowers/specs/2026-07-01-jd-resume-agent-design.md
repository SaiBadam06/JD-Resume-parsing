# JD Intake & Resume Screening Agents — Design Spec
**Date:** 2026-07-01  
**Project:** Opelsoft Staffing — Phase 1 (Standalone Module)  
**Status:** Approved

---

## Overview

A standalone Next.js application with two AI agents:
1. **Job Intake Agent** — paste a JD → Gemini parses it → structured spec saved to Supabase
2. **Resume Screening Agent** — upload a resume → extracted text scored against a saved JD spec via Gemini ATS logic → score (0–100) + reason + eligibility saved to Supabase

Built as a separate project first; integration into the main Opelsoft Dashboard is a future step.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Frontend + API | Next.js 15 (App Router, TypeScript) |
| Database + Storage | Supabase (PostgreSQL + Storage bucket) |
| AI | Gemini 2.5 Flash (`gemini-2.5-flash`) |
| PDF parsing | `pdf-parse` |
| DOCX parsing | `mammoth` |
| Styling | Tailwind CSS |

---

## Architecture & Data Flow

### Job Intake Agent
```
User pastes raw JD text
  → POST /api/parse-jd
  → Gemini 2.5 Flash extracts structured JSON spec
  → Saved to Supabase `job_specs` table
  → UI shows parsed spec for user review
  → [Save & Screen Resumes] navigates to /jobs/[id]
```

### Resume Screening Agent
```
User selects a JD, uploads resume (PDF / docx / txt)
  → POST /api/screen-resume (FormData)
  → Server extracts text from file
  → MD5 hash of file content computed
  → Check Supabase: resume_screenings WHERE job_spec_id = ? AND resume_hash = ?
      → Cache hit: return saved result (no Gemini call)
      → Cache miss:
           → Send JD spec JSON + resume text to Gemini 2.5 Flash
           → Gemini returns { score: int, reason: string, eligibility: string }
           → Upload file to Supabase Storage bucket `resumes/`
           → Save result to `resume_screenings`
  → UI displays score card + past screenings list
```

---

## Database Schema

### `job_specs`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
title           text NOT NULL
required_skills text[]
nice_to_have    text[]
years_exp       text
education       text
work_type       text        -- 'Remote' | 'Hybrid' | 'Onsite'
employment_type text        -- 'Full-time' | 'Contract' | 'Part-time'
location        text
raw_jd          text        -- original pasted JD
created_at      timestamptz DEFAULT now()
```

### `resume_screenings`
```sql
id              uuid PRIMARY KEY DEFAULT gen_random_uuid()
job_spec_id     uuid REFERENCES job_specs(id) ON DELETE CASCADE
candidate_name  text
resume_url      text        -- Supabase Storage URL
resume_hash     text        -- MD5 of file bytes (cache key)
score           int         -- 0–100
reason          text        -- Gemini explanation
eligibility     text        -- 'Eligible' | 'Partially Eligible' | 'Not Eligible'
created_at      timestamptz DEFAULT now()
```

### Supabase Storage
```
bucket: resumes (public: false)
  path: {job_spec_id}/{resume_hash}.{ext}
```

### RLS Policies
- All handled by the developer — no user auth in Phase 1, service role key used server-side only
- `job_specs`: INSERT, SELECT via service role
- `resume_screenings`: INSERT, SELECT via service role
- `resumes` bucket: upload + read via service role

---

## Pages & Routes

| Route | Purpose |
|---|---|
| `/` | Redirect to `/jobs` |
| `/jobs` | List all parsed JDs (title, date, screening count) |
| `/jobs/new` | Paste JD → parse → review spec → save |
| `/jobs/[id]` | View JD spec + upload resume + view past screenings |

---

## API Routes

### `POST /api/parse-jd`
**Body:** `{ jd_text: string }`  
**Flow:**
1. Send `jd_text` to Gemini 2.5 Flash with extraction prompt
2. Parse JSON response into structured spec
3. Insert into `job_specs`
4. Return `{ id, ...spec }`

**Gemini prompt:**
```
Extract a structured ATS spec from this job description.
Return ONLY valid JSON with these fields:
{
  "title": string,
  "required_skills": string[],
  "nice_to_have": string[],
  "years_exp": string,
  "education": string,
  "work_type": "Remote" | "Hybrid" | "Onsite",
  "employment_type": "Full-time" | "Contract" | "Part-time",
  "location": string
}
Job Description:
{jd_text}
```

### `POST /api/screen-resume`
**Body:** `FormData { file: File, job_spec_id: string, candidate_name: string }`  
**Flow:**
1. Extract text from file (pdf-parse / mammoth / raw text)
2. MD5 hash file buffer
3. Check `resume_screenings` for cache hit on `(job_spec_id, resume_hash)`
4. If hit: return cached result
5. If miss: fetch `job_specs` row, call Gemini, upload file to Storage, insert screening row
6. Return `{ score, reason, eligibility, candidate_name, created_at }`

**Gemini prompt:**
```
You are an ATS (Applicant Tracking System).
Score this resume against the job spec below.

Job Spec:
{spec JSON}

Resume Text:
{resume_text}

Return ONLY valid JSON:
{
  "score": <integer 0-100>,
  "reason": <2-3 sentence explanation of the score>,
  "eligibility": "Eligible" | "Partially Eligible" | "Not Eligible"
}
Eligibility rules: score >= 70 → Eligible, 40–69 → Partially Eligible, < 40 → Not Eligible.
```

---

## UI Wireframes

### `/jobs/new`
```
Paste Job Description
[ textarea — raw JD text                    ]
[ Parse JD ]

── Parsed Spec ──────────────────────────────
Title:           Senior React Developer
Required Skills: React, TypeScript, GraphQL
Nice-to-have:    AWS, Docker
Experience:      3–5 years
Education:       Bachelor's in CS
Work Type:       Remote
Employment:      Full-time
Location:        USA

[ Save & Screen Resumes → ]
```

### `/jobs/[id]`
```
JD: Senior React Developer   [view full spec ▾]

Upload Resume
[ Drop PDF / docx / txt here or click to browse ]
Candidate Name: [ _________________ ]
[ Screen Resume ]

── Result ────────────────────────────────────
Score:      82 / 100   ✅ Eligible
Reason:     Strong React and TypeScript background...

── Past Screenings ───────────────────────────
Candidate        Score   Eligibility    Date
John Doe         82      Eligible       Jul 1
Jane Smith       54      Partial        Jun 30
```

---

## Caching Strategy

- **Key:** `(job_spec_id, resume_hash)` — MD5 of raw file bytes
- **Benefit:** Same resume re-uploaded against same JD → no Gemini API call, instant result
- **No TTL** — scores are deterministic for a fixed spec + resume pair

---

## Out of Scope (Phase 1)

- Bulk resume upload (planned Phase 2 — ranked list with drill-down)
- User authentication
- Integration with main Opelsoft Dashboard
- Email notifications
- Export to PDF/CSV

---

## Future: Bulk Resume Mode (Phase 2)

When added, the `/jobs/[id]` screener will support:
- Multi-file upload → batch Gemini calls (parallelised)
- Ranked table: sorted by score descending
- Click a row → slide-in panel with score, reason, eligibility detail
