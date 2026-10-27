import type { Metadata } from 'next'
import { Press_Start_2P, VT323 } from 'next/font/google'
import './globals.css'
import { QueryProvider } from '@/components/QueryProvider'

// Pixel font for headings and buttons, terminal font for data. next/font downloads them at
// build time and serves them from this site, so browsers never contact Google.
const pixel = Press_Start_2P({
  weight: '400',
  subsets: ['latin', 'latin-ext'],
  variable: '--font-press-start',
})
const terminal = VT323({
  weight: '400',
  subsets: ['latin', 'latin-ext'],
  variable: '--font-vt323',
})

export const metadata: Metadata = {
  title: 'SOGGA',
  description: 'Discord guild and user activity tracker',
  robots: { index: false, follow: false },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${pixel.variable} ${terminal.variable}`}>
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  )
}
