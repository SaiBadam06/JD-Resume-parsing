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
