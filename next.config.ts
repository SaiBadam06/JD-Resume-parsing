import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // ponytail: pdf-parse uses DOMMatrix (browser API) — must load via Node.js, not bundled
  serverExternalPackages: ['pdf-parse'],
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
}

export default nextConfig
