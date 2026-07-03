import type { Metadata } from 'next'
import { Space_Grotesk } from 'next/font/google'
import './globals.css'
import { Sidebar } from './components/sidebar'
import { Topbar } from './components/topbar'

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
})

export const metadata: Metadata = {
  title: 'Opelsoft JD Screener',
  description: 'AI-powered job description parsing and resume screening',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={spaceGrotesk.variable}>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <div className="flex min-h-screen">
          <Sidebar />
          <div className="flex-1 flex flex-col ml-[15.5rem] min-h-screen">
            <Topbar />
            <main className="flex-1 bg-muted/30 p-6">
              {children}
            </main>
          </div>
        </div>
      </body>
    </html>
  )
}
