import { Dashboard } from '@/components/Dashboard'
import { SessionBar } from '@/components/SessionBar'

export default function Home() {
  return (
    <main className="min-h-screen bg-background">
      <SessionBar />
      <Dashboard />
    </main>
  )
}
