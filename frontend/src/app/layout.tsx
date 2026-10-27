import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { QueryProvider } from '@/components/QueryProvider'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'SOGGA Bot - Discord Analytics',
  description:
    'Centralized Discord analytics platform for tracking user behavior, guild activity, and real-time monitoring',
  keywords: ['discord', 'analytics', 'bot', 'monitoring', 'dashboard'],
  authors: [{ name: 'SOGGA Bot' }],
  openGraph: {
    title: 'SOGGA Bot - Discord Analytics',
    description: 'Centralized Discord analytics platform',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  )
}
