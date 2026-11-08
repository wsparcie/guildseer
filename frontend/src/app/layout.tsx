import type { Metadata } from 'next'
import { Cinzel, Inter } from 'next/font/google'
import './globals.css'
import { Backdrop } from '@/components/Backdrop'
import { QueryProvider } from '@/components/QueryProvider'

const sans = Inter({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-inter',
})
const display = Cinzel({
  weight: ['600', '700'],
  subsets: ['latin', 'latin-ext'],
  variable: '--font-cinzel',
})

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
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body>
        <Backdrop />
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  )
}
