'use client'

import { Fragment, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import type { JobSpec, ResumeAnalysis, ResumeScreening } from '../../types'

function EligibilityBadge({ eligibility }: { eligibility: string }) {
  const styles = {
    'Eligible': 'bg-success/10 text-success',
    'Partially Eligible': 'bg-warning/10 text-warning-foreground',
    'Not Eligible': 'bg-destructive/10 text-destructive',
  }[eligibility] ?? 'bg-muted text-muted-foreground'

  return (
    <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${styles}`}>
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
  const [files, setFiles] = useState<File[]>([])
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [failures, setFailures] = useState<{ name: string; error: string }[]>([])
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)

  async function fetchData() {
    const [jobRes, screenRes] = await Promise.all([
      fetch(`/api/jobs/${jobId}`),
      fetch(`/api/jobs/${jobId}/screenings`),
    ])
    if (jobRes.ok) setJob(await jobRes.json())
    if (screenRes.ok) setScreenings(await screenRes.json())
  }

  useEffect(() => {
    fetchData()
    // ponytail: no cleanup needed — setState no-ops after unmount in React 18
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId])

  async function screenOne(file: File) {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('job_spec_id', jobId)
    const res = await fetch('/api/screen-resume', { method: 'POST', body: formData })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(body.error ?? 'Screening failed')
    }
  }

  async function handleScreen() {
    if (files.length === 0) return
    setLoading(true)
    setError('')
    setFailures([])
    setProgress({ done: 0, total: files.length })

    // ponytail: pool of 3 workers over a shared cursor — enough parallelism without
    // tripping Gemini/GitHub rate limits; bump POOL if you move to higher API tiers
    const POOL = 3
    const queue = [...files]
    const fails: { name: string; error: string }[] = []
    async function worker() {
      for (let f = queue.shift(); f; f = queue.shift()) {
        try {
          await screenOne(f)
        } catch (e) {
          fails.push({ name: f.name, error: (e as Error).message })
        }
        setProgress((p) => ({ ...p, done: p.done + 1 }))
      }
    }
    await Promise.all(Array.from({ length: Math.min(POOL, files.length) }, worker))

    setFailures(fails)
    setFiles([])
    await fetchData()
    setLoading(false)
  }

  if (!job) return <p className="text-muted-foreground text-sm">Loading...</p>

  return (
    <div className="max-w-2xl">
      {/* Job header */}
      <div className="mb-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{job.title}</h1>
            <p className="text-sm text-muted-foreground mt-0.5">{screenings.length} resume{screenings.length !== 1 ? 's' : ''} screened</p>
          </div>
          <button
            onClick={() => setSpecOpen(!specOpen)}
            className="text-sm text-primary hover:text-primary/80 font-medium shrink-0 mt-1"
          >
            {specOpen ? 'Hide spec ▲' : 'View spec ▾'}
          </button>
        </div>
        {specOpen && (
          <div className="mt-3 bg-muted rounded-xl p-4 text-sm space-y-2">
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

      {/* Upload card */}
      <div className="rounded-xl ring-1 ring-foreground/10 bg-card p-6 mb-4">
        <h2 className="text-base font-semibold text-card-foreground mb-4">Screen Resumes</h2>
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            const dropped = Array.from(e.dataTransfer.files)
            if (dropped.length) setFiles(dropped)
          }}
          onClick={() => document.getElementById('file-input')?.click()}
          className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
            dragging
              ? 'border-primary bg-accent/30'
              : files.length
              ? 'border-primary/40 bg-accent/10'
              : 'border-border hover:border-primary/40 hover:bg-muted/50'
          }`}
        >
          {files.length ? (
            <p className="text-sm text-foreground font-medium">
              📄 {files.length} file{files.length !== 1 ? 's' : ''} selected
              {files.length === 1 && ` — ${files[0].name}`}
            </p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">Drop PDF, docx, or txt files here — one or many</p>
              <p className="text-xs text-muted-foreground/70 mt-1">or click to browse</p>
            </>
          )}
          <input
            id="file-input"
            type="file"
            accept=".pdf,.docx,.txt"
            multiple
            className="hidden"
            onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
          />
        </div>

        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}

        {loading && (
          <div className="mt-3">
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>Screening…</span>
              <span>{progress.done}/{progress.total}</span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
              />
            </div>
          </div>
        )}

        {!loading && failures.length > 0 && (
          <div className="mt-3 text-sm">
            <p className="text-destructive font-medium">{failures.length} failed:</p>
            <ul className="list-disc list-inside text-muted-foreground text-xs mt-1 max-h-32 overflow-auto">
              {failures.map((f, i) => <li key={i}>{f.name} — {f.error}</li>)}
            </ul>
          </div>
        )}

        <button
          onClick={handleScreen}
          disabled={loading || files.length === 0}
          className="mt-3 bg-primary text-primary-foreground px-5 py-2 rounded-lg hover:bg-primary/80 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-all"
        >
          {loading ? 'Screening…' : `Screen ${files.length || ''} Resume${files.length !== 1 ? 's' : ''}`.trim()}
        </button>
      </div>

      {/* Past screenings */}
      {screenings.length > 0 && (
        <div className="rounded-xl ring-1 ring-foreground/10 bg-card p-6">
          <h2 className="text-base font-semibold text-card-foreground mb-4">Past Screenings</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-muted-foreground border-b border-border">
                <th className="text-left pb-2 font-medium">Candidate</th>
                <th className="text-right pb-2 font-medium">Score</th>
                <th className="text-right pb-2 font-medium">Eligibility</th>
                <th className="text-right pb-2 font-medium">Date</th>
              </tr>
            </thead>
            <tbody>
              {screenings.map((s) => (
                <Fragment key={s.id}>
                  <tr className="border-b border-border/50 last:border-0">
                    <td className="py-2.5 font-medium text-foreground">{s.candidate_name}</td>
                    <td className="py-2.5 text-right">
                      <button
                        onClick={() => setOpenId(openId === s.id ? null : s.id)}
                        className="font-semibold text-primary hover:text-primary/70 underline decoration-dotted underline-offset-4 cursor-pointer"
                        title="View score reasoning"
                      >
                        {s.score}
                      </button>
                    </td>
                    <td className="py-2.5 text-right">
                      <EligibilityBadge eligibility={s.eligibility} />
                    </td>
                    <td className="py-2.5 text-right text-muted-foreground">
                      {new Date(s.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                  {openId === s.id && (
                    <tr className="border-b border-border/50 last:border-0">
                      <td colSpan={4} className="pb-3">
                        <p className="text-sm text-foreground leading-relaxed bg-muted rounded-lg p-3 mt-1">{s.reason}</p>
                        {s.analysis ? (
                          <AnalysisPanel analysis={s.analysis} />
                        ) : (
                          <p className="text-xs text-muted-foreground mt-2">
                            No detailed analysis for this screening — re-upload the resume to generate one.
                          </p>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

const VERDICT_STYLE: Record<string, string> = {
  Strong: 'bg-success/10 text-success',
  Partial: 'bg-warning/10 text-warning-foreground',
  Missing: 'bg-destructive/10 text-destructive',
}

function AnalysisPanel({ analysis }: { analysis: ResumeAnalysis }) {
  const { parsed_resume: p, github_repos, score_breakdown, requirement_matches } = analysis
  return (
    <div className="mt-3 space-y-4 text-sm bg-muted rounded-lg p-4">
      {requirement_matches?.length > 0 && (
        <section>
          <h3 className="font-semibold text-foreground mb-2">Requirement Match</h3>
          <div className="space-y-1.5">
            {requirement_matches.map((m, i) => (
              <div key={i} className="flex gap-2.5">
                <span className={`shrink-0 w-16 text-center text-xs font-medium px-1.5 py-0.5 rounded ${VERDICT_STYLE[m.verdict] ?? 'bg-muted-foreground/10 text-muted-foreground'}`}>
                  {m.verdict}
                </span>
                <div>
                  <span className="font-medium text-foreground">{m.requirement}</span>
                  <span className="text-muted-foreground/70 text-xs"> · {m.type}</span>
                  {m.evidence && <p className="text-muted-foreground text-xs">{m.evidence}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {score_breakdown?.length > 0 && (
        <section>
          <h3 className="font-semibold text-foreground mb-2">Score Breakdown</h3>
          <div className="space-y-1.5">
            {score_breakdown.map((b) => (
              <div key={b.category} className="flex gap-3">
                <span className="w-44 shrink-0 text-muted-foreground">{b.category}</span>
                <span className="w-14 shrink-0 font-semibold text-primary">{b.points}/{b.max}</span>
                <span className="text-foreground">{b.note}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {p?.experiences?.length > 0 && (
        <section>
          <h3 className="font-semibold text-foreground mb-2">Experience</h3>
          <div className="space-y-2">
            {p.experiences.map((e, i) => (
              <div key={i}>
                <p className="font-medium text-foreground">
                  {e.role}{e.company && ` — ${e.company}`}
                  {e.duration && <span className="text-muted-foreground font-normal"> ({e.duration})</span>}
                </p>
                {e.highlights?.length > 0 && (
                  <ul className="list-disc list-inside text-muted-foreground mt-0.5">
                    {e.highlights.map((h, j) => <li key={j}>{h}</li>)}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {p?.projects?.length > 0 && (
        <section>
          <h3 className="font-semibold text-foreground mb-2">Projects</h3>
          <div className="space-y-1.5">
            {p.projects.map((pr, i) => (
              <div key={i}>
                <span className="font-medium text-foreground">{pr.name}</span>
                {pr.description && <span className="text-muted-foreground"> — {pr.description}</span>}
                {pr.tech?.length > 0 && <span className="text-muted-foreground/70"> [{pr.tech.join(', ')}]</span>}
              </div>
            ))}
          </div>
        </section>
      )}

      {github_repos?.length > 0 && (
        <section>
          <h3 className="font-semibold text-foreground mb-2">GitHub</h3>
          <div className="space-y-1.5">
            {github_repos.map((r) => (
              <div key={r.url} className="flex flex-wrap items-baseline gap-x-2">
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
                  {r.name}
                </a>
                {r.verified ? (
                  <span className="text-muted-foreground text-xs">
                    {r.language && `${r.language} · `}⭐ {r.stars}
                    {r.pushed_at && ` · last push ${new Date(r.pushed_at).toLocaleDateString()}`}
                  </span>
                ) : (
                  <span className="text-xs px-1.5 py-0.5 rounded bg-warning/10 text-warning-foreground">unverified — not found on GitHub</span>
                )}
                {r.description && <span className="text-muted-foreground w-full text-xs">{r.description}</span>}
              </div>
            ))}
          </div>
        </section>
      )}

      {p?.skills?.length > 0 && (
        <section>
          <h3 className="font-semibold text-foreground mb-2">Skills</h3>
          <p className="text-muted-foreground">{p.skills.join(', ')}</p>
        </section>
      )}
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <dt className="w-36 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="text-foreground font-medium">{value}</dd>
    </div>
  )
}
