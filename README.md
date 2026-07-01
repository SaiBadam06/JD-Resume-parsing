# Opelsoft JD Screener — Phase 1

AI-powered job description parsing and resume screening.

## Setup

1. Clone this repo
2. `npm install`
3. Copy `.env.local.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL` — from Supabase Dashboard → Project Settings → API
   - `SUPABASE_SERVICE_ROLE_KEY` — service_role key (not anon key)
   - `GEMINI_API_KEY` — from Google AI Studio
4. Run the Supabase migration: paste `supabase/migrations/0001_init.sql` into Supabase Dashboard → SQL Editor → Run
5. `npm run dev` → http://localhost:3000

## Usage

- **Parse a JD:** Go to `/jobs/new`, paste the recruiter's raw description paragraph, click Parse JD
- **Screen a resume:** From the parsed spec page, upload a PDF, docx, or txt resume
- **View results:** Score (0–100), eligibility badge, and Gemini's reason shown instantly. Results cached — same resume against same JD returns instantly on re-upload.

## Stack

Next.js 15 · Supabase (PostgreSQL + Storage) · Gemini 2.5 Flash · Tailwind CSS
