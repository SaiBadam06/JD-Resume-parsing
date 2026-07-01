'use client'

import { useEffect, useState } from 'react'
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

  async function fetchData() {
    const [jobRes, screenRes] = await Promise.all([
      fetch(`/api/jobs/${jobId}`),
      fetch(`/api/jobs/${jobId}/screenings`),
    ])
    if (jobRes.ok) setJob(await jobRes.json())
    if (screenRes.ok) setScreenings(await screenRes.json())
  }

  useEffect(() => {
    let active = true
    Promise.all([
      fetch(`/api/jobs/${jobId}`),
      fetch(`/api/jobs/${jobId}/screenings`),
    ]).then(async ([jobRes, screenRes]) => {
      if (!active) return
      if (jobRes.ok) setJob(await jobRes.json())
      if (screenRes.ok) setScreenings(await screenRes.json())
    })
    return () => { active = false }
  }, [jobId])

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

      <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
        <h2 className="text-lg font-semibold mb-4">Screen a Resume</h2>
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
