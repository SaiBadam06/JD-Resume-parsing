import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // ponytail: pdf-parse v1 bundles its own pdfjs fork — must stay external so Node.js
  // loads it natively; Turbopack would otherwise try to bundle pdfjs and break it
  serverExternalPackages: ['pdf-parse'],
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
}

export default nextConfig
