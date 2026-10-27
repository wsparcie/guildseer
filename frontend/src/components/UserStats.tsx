'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

export function UserStats({ users }: { users: any[] }) {
  const [selectedUser, setSelectedUser] = useState<string | null>(null)

  const { data: userDetails } = useQuery({
    queryKey: ['user', selectedUser],
    queryFn: () => (selectedUser ? api.getUser(selectedUser) : null),
    enabled: !!selectedUser,
  })

  const { data: userActivity } = useQuery({
    queryKey: ['user-activity', selectedUser],
    queryFn: () => (selectedUser ? api.getUserActivity(selectedUser, 7) : null),
    enabled: !!selectedUser,
  })

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4">User Statistics</h2>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* User List */}
          <div className="lg:col-span-1">
            <h3 className="font-medium mb-3">Users ({users?.length || 0})</h3>
            <div className="max-h-96 overflow-y-auto space-y-2">
              {users?.map((user) => (
                <div
                  key={user.id}
                  className={`p-3 rounded cursor-pointer transition-colors ${
                    selectedUser === user.id
                      ? 'bg-blue-100 border-blue-300'
                      : 'bg-gray-50 hover:bg-gray-100'
                  }`}
                  onClick={() => setSelectedUser(user.id)}
                >
                  <div className="flex items-center space-x-3">
                    <StatusIndicator status={user.status?.value} />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{user.username}</p>
                      <p className="text-xs text-gray-500">
                        {user.userGuilds?.length || 0} guilds
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* User Details */}
          <div className="lg:col-span-2">
            {selectedUser && userDetails ? (
              <UserDetailsPanel user={userDetails} activity={userActivity} />
            ) : (
              <div className="flex items-center justify-center h-96 text-gray-500">
                Select a user to view details
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function UserDetailsPanel({ user, activity }: { user: any; activity: any }) {
  const activityData =
    activity?.messages
      ?.map((msg: any) => ({
        date: new Date(msg.timestamp).toLocaleDateString(),
        messages: 1,
      }))
      .reduce((acc: any[], item: any) => {
        const existing = acc.find((a: any) => a.date === item.date)
        if (existing) {
          existing.messages += item.messages
        } else {
          acc.push(item)
        }
        return acc
      }, []) || []

  return (
    <div className="space-y-6">
      {/* User Header */}
      <div className="flex items-center space-x-4">
        <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
          <span className="text-xl font-bold text-blue-600">
            {user.username[0].toUpperCase()}
          </span>
        </div>
        <div>
          <h3 className="text-xl font-semibold">{user.username}</h3>
          <p className="text-gray-600">{user.tag}</p>
          <StatusIndicator status={user.status?.value} />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Messages" value={user.stats?.messageCount || 0} />
        <StatCard title="Voice Time" value={user.stats?.voiceTime || 0} />
        <StatCard title="Guilds" value={user.userGuilds?.length || 0} />
        <StatCard title="Status" value={user.status?.value || 'unknown'} />
      </div>

      {/* Activity Chart */}
      {activityData.length > 0 && (
        <div className="h-64">
          <h4 className="font-medium mb-2">Message Activity (7 days)</h4>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={activityData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="messages" stroke="#3B82F6" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Guilds List */}
      <div>
        <h4 className="font-medium mb-2">User Guilds</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {user.userGuilds?.map((userGuild: any) => (
            <div key={userGuild.id} className="bg-gray-50 rounded p-3">
              <h5 className="font-medium">{userGuild.guild.name?.value}</h5>
              <p className="text-sm text-gray-600">
                Joined: {new Date(userGuild.joinedAt).toLocaleDateString()}
              </p>
              <p className="text-sm text-gray-600">
                Roles: {userGuild.roles?.length || 0}
              </p>
            </div>
          ))}
        </div>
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

function StatCard({ title, value }: { title: string; value: string | number }) {
  return (
    <div className="bg-white rounded-lg shadow p-4">
      <p className="text-sm font-medium text-gray-600">{title}</p>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
    </div>
  )
}
