import { readFileSync } from 'fs'
import { createClient } from '@supabase/supabase-js'

const url = 'https://dqdbrnpdoqtithcuoytw.supabase.co'
const key = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!key) {
  console.error('SUPABASE_SERVICE_ROLE_KEY not set')
  process.exit(1)
}

const supabase = createClient(url, key)

// Test connection by checking if job_specs table exists
const { error } = await supabase.from('job_specs').select('id').limit(1)

if (error && error.code === '42P01') {
  console.log('❌ Tables do not exist yet — please run the migration SQL manually.')
  console.log('\nGo to: https://supabase.com/dashboard/project/dqdbrnpdoqtithcuoytw/sql/new')
  console.log('Paste and run: supabase/migrations/0001_init.sql')
} else if (error) {
  console.error('❌ Connection error:', error.message)
} else {
  console.log('✅ Supabase connected — job_specs table exists')

  // Check resume_screenings
  const { error: e2 } = await supabase.from('resume_screenings').select('id').limit(1)
  if (e2) {
    console.log('❌ resume_screenings table missing — please run migration')
  } else {
    console.log('✅ resume_screenings table exists')
    console.log('\n🚀 Database ready. Run: npm run dev')
  }
}
