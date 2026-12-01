import type { Metadata } from 'next'
import { Landing } from '@/components/Landing'

export const metadata: Metadata = {
  title: 'Guildseer: private Discord analytics',
  description:
    'Private analytics for the Discord communities you run: activity, members and AI summaries, without selling anyone\'s data.',
  robots: { index: true, follow: true },
}

export default function Home() {
  return <Landing />
}
