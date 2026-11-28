import type { Metadata } from 'next'
import './globals.css'
import { QueryProvider } from '@/components/QueryProvider'

// Inter is self-hosted and declared with @font-face in globals.css, so there is no
// build-time request to Google Fonts.

export const metadata: Metadata = {
  title: 'SOGGA',
  description: 'Private Discord guild and user activity analytics',
  robots: { index: false, follow: false },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  )
}
