'use client'

import { useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { UserStats } from './UserStats'
import { GuildStats } from './GuildStats'
import { LiveData } from './LiveData'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export function Dashboard() {
  const [activeTab, setActiveTab] = useState('overview')

  const { data: users } = useQuery({
    queryKey: ['users'],
    queryFn: () => api.getUsers(50),
  })

  const { data: guilds } = useQuery({
    queryKey: ['guilds'],
    queryFn: () => api.getGuilds(50),
  })

  const { data: liveData } = useQuery({
    queryKey: ['live-users'],
    queryFn: () => api.getLiveUsers(),
    refetchInterval: 10000, // Refresh every 10 seconds
  })


const asciiArtStyle = {
  fontFamily: 'monospace',
  whiteSpace: 'pre',
};

return (
  <div className="container mx-auto p-6">
    <header className="mb-8 flex items-center justify-between">
      <div className="flex-1">
        <h1 className="text-4xl font-bold mb-2">Dashboard</h1>
        <p className="text-gray-600">
          Discord Guild & User Activity Tracking
        </p>
      </div>
      <div style={asciiArtStyle} className="text-right text-gray-600">
        {`
 ▄▄▄▄▄▄▄ ▄▄▄▄▄▄▄ ▄▄▄▄▄▄▄ ▄▄▄▄▄▄▄ ▄▄▄▄▄▄ 
█       █       █       █       █      █
█  ▄▄▄▄▄█   ▄   █   ▄▄▄▄█   ▄▄▄▄█  ▄   █
█ █▄▄▄▄▄█  █ █  █  █  ▄▄█  █  ▄▄█ █▄█  █
█▄▄▄▄▄  █  █▄█  █  █ █  █  █ █  █      █
 ▄▄▄▄▄█ █       █  █▄▄█ █  █▄▄█ █  ▄   █
█▄▄▄▄▄▄▄█▄▄▄▄▄▄▄█▄▄▄▄▄▄▄█▄▄▄▄▄▄▄█▄█ █▄▄█
        `}
      </div>
    </header>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="guilds">Guilds</TabsTrigger>
          <TabsTrigger value="live">Live Data</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <StatCard
              title="Total Users"
              value={users?.length || 0}
              icon="👥"
            />
            <StatCard
              title="Total Guilds"
              value={guilds?.length || 0}
              icon="🏰"
            />
            <StatCard
              title="Active Users"
              value={liveData?.length || 0}
              icon="🟢"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <RecentActivity users={users} />
            <TopGuilds guilds={guilds} />
          </div>
        </TabsContent>

        <TabsContent value="users">
          <UserStats users={users} />
        </TabsContent>

        <TabsContent value="guilds">
          <GuildStats guilds={guilds} />
        </TabsContent>

        <TabsContent value="live">
          <LiveData />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function StatCard({
  title,
  value,
  icon,
}: {
  title: string
  value: number
  icon: string
}) {
  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-3xl font-bold text-gray-900">{value}</p>
        </div>
        <div className="text-4xl">{icon}</div>
      </div>
    </div>
  )
}

function RecentActivity({ users }: { users: any[] }) {
  const recentUsers = users?.slice(0, 10) || []

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-lg font-semibold mb-4">Recent Activity</h3>
      <div className="space-y-3">
        {recentUsers.map((user) => (
          <div key={user.id} className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
              <span className="text-sm font-medium text-blue-600">
                {user.username[0].toUpperCase()}
              </span>
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium">{user.username}</p>
              <p className="text-xs text-gray-500">
                {new Date(user.updatedAt).toLocaleString()}
              </p>
            </div>
            <StatusIndicator status={user.status?.value} />
          </div>
        ))}
      </div>
    </div>
  )
}

function TopGuilds({ guilds }: { guilds: any[] }) {
  const topGuilds = guilds?.slice(0, 10) || []

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-lg font-semibold mb-4">Top Guilds</h3>
      <div className="space-y-3">
        {topGuilds.map((guild) => (
          <div key={guild.id} className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-sm font-medium">{guild.name?.value}</p>
              <p className="text-xs text-gray-500">
                {guild._count?.userGuilds} members
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-medium">{guild._count?.messages}</p>
              <p className="text-xs text-gray-500">messages</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function StatusIndicator({ status }: { status: string }) {
  const statusColors = {
    online: 'bg-green-500',
    idle: 'bg-yellow-500',
    dnd: 'bg-red-500',
    offline: 'bg-gray-400',
  }

  return (
    <div
      className={`w-3 h-3 rounded-full ${
        statusColors[status as keyof typeof statusColors] || statusColors.offline
      }`}
    />
  )
}
