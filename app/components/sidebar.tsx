'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BriefcaseIcon, PlusCircleIcon, ScanTextIcon } from 'lucide-react'

const navItems = [
  {
    href: '/jobs',
    label: 'Job Descriptions',
    icon: BriefcaseIcon,
    isActive: (p: string) => p === '/jobs' || (p.startsWith('/jobs/') && p !== '/jobs/new'),
  },
  {
    href: '/jobs/new',
    label: 'Parse New JD',
    icon: PlusCircleIcon,
    isActive: (p: string) => p === '/jobs/new',  // exact match only
  },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="w-[15.5rem] h-screen fixed top-0 left-0 bg-background border-r border-border flex flex-col z-20">
      {/* Logo */}
      <div className="h-14 flex items-center gap-2.5 px-4 border-b border-border shrink-0">
        <div className="size-7 rounded-lg bg-primary flex items-center justify-center shrink-0">
          <ScanTextIcon className="size-4 text-primary-foreground" />
        </div>
        <div className="flex flex-col leading-none gap-0.5">
          <span className="font-bold text-sm tracking-tight text-foreground">Opelsoft</span>
          <span className="text-[0.65rem] text-muted-foreground font-medium">JD Screener</span>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3">
        <p className="text-[0.7rem] font-semibold tracking-wider uppercase text-muted-foreground px-2 mb-2 mt-2">
          WORKSPACE
        </p>
        <ul className="space-y-0.5">
          {navItems.map(({ href, label, icon: Icon, isActive }) => {
            const active = isActive(pathname)
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={`flex items-center gap-3 h-11 px-3 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/30'
                      : 'text-foreground/70 hover:text-foreground hover:bg-muted'
                  }`}
                >
                  <Icon className="size-[1.15rem] shrink-0" />
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-border shrink-0">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <div className="size-7 rounded-full bg-primary flex items-center justify-center shrink-0">
            <span className="text-xs font-semibold text-primary-foreground">OP</span>
          </div>
          <div className="flex flex-col leading-none gap-0.5">
            <span className="text-sm font-medium text-foreground">Opelsoft</span>
            <span className="text-[0.65rem] text-muted-foreground">Recruiter</span>
          </div>
        </div>
      </div>
    </aside>
  )
}
