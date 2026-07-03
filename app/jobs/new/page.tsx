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
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Parse Job Description</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Paste a raw JD — AI will extract the structured spec</p>
      </div>

      <div className="rounded-xl ring-1 ring-foreground/10 bg-card p-6 mb-4">
        <label className="block text-sm font-medium text-card-foreground mb-2">
          Job description
        </label>
        <textarea
          className="w-full rounded-lg border border-border bg-transparent px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary resize-none transition-all"
          rows={8}
          placeholder="e.g. We are looking for a Senior React developer with 3+ years of experience in TypeScript and GraphQL. The role is remote, full-time, based in the US..."
          value={jdText}
          onChange={(e) => setJdText(e.target.value)}
        />
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
        <button
          onClick={handleParse}
          disabled={loading || !jdText.trim()}
          className="mt-3 bg-primary text-primary-foreground px-5 py-2 rounded-lg hover:bg-primary/80 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-all"
        >
          {loading ? 'Parsing...' : 'Parse JD'}
        </button>
      </div>

      {parsed && (
        <div className="rounded-xl ring-1 ring-foreground/10 bg-card p-6">
          <h2 className="text-base font-semibold text-card-foreground mb-4">Parsed Spec</h2>
          <dl className="space-y-2.5 text-sm">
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
            className="mt-6 bg-primary text-primary-foreground px-5 py-2 rounded-lg hover:bg-primary/80 text-sm font-medium transition-all"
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
      <dt className="w-36 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="text-foreground font-medium">{value}</dd>
    </div>
  )
}
