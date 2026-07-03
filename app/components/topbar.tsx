'use client'

import { usePathname } from 'next/navigation'

function getTitle(pathname: string): string {
  if (pathname === '/jobs') return 'Job Descriptions'
  if (pathname === '/jobs/new') return 'Parse New JD'
  if (pathname.startsWith('/jobs/')) return 'Screen Resumes'
  return 'Opelsoft JD Screener'
}

export function Topbar() {
  const pathname = usePathname()
  return (
    <header className="h-14 sticky top-0 z-10 flex items-center px-6 border-b border-border bg-background/70 backdrop-blur-sm shrink-0">
      <span className="text-sm font-semibold text-foreground">{getTitle(pathname)}</span>
    </header>
  )
}
