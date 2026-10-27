import type { NextConfig } from 'next'

// The backend is never exposed: the Next.js server proxies /api and /auth to it, so the
// browser talks to one origin and the session cookie stays first-party. Rewrites are
// fixed at build time; `backend` is the compose service name.
const backend = process.env.BACKEND_URL ?? 'http://backend:3001'

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${backend}/api/:path*` },
      { source: '/auth/:path*', destination: `${backend}/auth/:path*` },
    ]
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'same-origin' },
        ],
      },
    ]
  },
}

export default nextConfig
