import type { Metadata } from 'next'
import { Bangers, Comic_Neue } from 'next/font/google'
import './globals.css'
import { QueryProvider } from '@/components/QueryProvider'

// Bangers: a loud comic-book display face for headings, buttons and labels. Comic Neue: a
// readable comic body face. next/font downloads both at build time and serves them from this
// site, so browsers never contact Google.
const display = Bangers({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-bangers',
})
const hud = Comic_Neue({
  weight: ['400', '700'],
  subsets: ['latin'],
  variable: '--font-comic',
})

export const metadata: Metadata = {
  title: 'Why So Serious?',
  description: 'Discord guild and user activity tracker',
  robots: { index: false, follow: false },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${display.variable} ${hud.variable}`}>
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  )
}
