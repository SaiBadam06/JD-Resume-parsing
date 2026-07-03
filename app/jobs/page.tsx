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
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Job Descriptions</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{jobs.length} job{jobs.length !== 1 ? 's' : ''} parsed</p>
        </div>
        <Link
          href="/jobs/new"
          className="bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/80 text-sm font-medium transition-all"
        >
          + Parse New JD
        </Link>
      </div>

      {jobs.length === 0 ? (
        <div className="rounded-xl ring-1 ring-foreground/10 bg-card p-16 text-center">
          <p className="text-muted-foreground mb-3 text-sm">No job descriptions yet.</p>
          <Link href="/jobs/new" className="text-primary hover:underline text-sm font-medium">
            Parse your first JD →
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {jobs.map((job) => (
            <Link
              key={job.id}
              href={`/jobs/${job.id}`}
              className="flex items-center justify-between rounded-xl ring-1 ring-foreground/10 bg-card px-5 py-4 hover:ring-primary/40 hover:shadow-sm transition-all"
            >
              <span className="font-medium text-card-foreground text-sm">{job.title}</span>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <span className="font-semibold text-foreground">{counts[job.id] ?? 0}</span>
                  &nbsp;screened
                </span>
                <span>{new Date(job.created_at).toLocaleDateString()}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
