import type { Metadata } from 'next'
import './globals.css'
import { Backdrop } from '@/components/Backdrop'
import { QueryProvider } from '@/components/QueryProvider'

export const metadata: Metadata = {
  title: 'SOGGA · Arkham Archive',
  description: 'Discord guild and user activity archive',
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
        <Backdrop />
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  )
}
