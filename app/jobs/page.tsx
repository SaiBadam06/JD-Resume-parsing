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
