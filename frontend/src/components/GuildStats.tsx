'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { StatCard } from './StatCard'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

export function GuildStats({ guilds }: { guilds: any[] }) {
  const [selectedGuild, setSelectedGuild] = useState<string | null>(null)

  const { data: guildDetails } = useQuery({
    queryKey: ['guild', selectedGuild],
    queryFn: () => (selectedGuild ? api.getGuild(selectedGuild) : null),
    enabled: !!selectedGuild,
  })

  const { data: guildUsers } = useQuery({
    queryKey: ['guild-users', selectedGuild],
    queryFn: () => (selectedGuild ? api.getGuildUsers(selectedGuild) : null),
    enabled: !!selectedGuild,
  })

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4">Guild Statistics</h2>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Guild List */}
          <div className="lg:col-span-1">
            <h3 className="font-medium mb-3">Guilds ({guilds?.length || 0})</h3>
            <div className="max-h-96 overflow-y-auto space-y-2">
              {guilds?.map((guild) => (
                <div
                  key={guild.id}
                  className={`p-3 rounded cursor-pointer transition-colors ${
                    selectedGuild === guild.id
                      ? 'bg-blue-100 border-blue-300'
                      : 'bg-gray-50 hover:bg-gray-100'
                  }`}
                  onClick={() => setSelectedGuild(guild.id)}
                >
                  <div className="space-y-1">
                    <p className="text-sm font-medium">{guild.name?.value}</p>
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>{guild._count?.userGuilds || 0} members</span>
                      <span>{guild._count?.messages || 0} messages</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Guild Details */}
          <div className="lg:col-span-2">
            {selectedGuild && guildDetails ? (
              <GuildDetailsPanel guild={guildDetails} users={guildUsers} />
            ) : (
              <div className="flex items-center justify-center h-96 text-gray-500">
                Select a guild to view details
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function GuildDetailsPanel({ guild, users }: { guild: any; users: any[] }) {
  const channelData =
    guild.stats?.channelStats?.slice(0, 10).map((channel: any) => ({
      name: `Channel ${channel.channelId.slice(-4)}`,
      messages: channel.messageCount,
    })) || []

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8']

  return (
    <div className="space-y-6">
      {/* Guild Header */}
      <div className="border-b pb-4">
        <h3 className="text-xl font-semibold">{guild.name?.value}</h3>
        {guild.description?.value && (
          <p className="text-gray-600 mt-1">{guild.description.value}</p>
        )}
        <p className="text-sm text-gray-500 mt-2">
          Created: {new Date(guild.createdAt).toLocaleDateString()}
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Members" value={guild._count?.userGuilds || 0} />
        <StatCard
          title="Total Messages"
          value={guild.stats?.totalMessages || 0}
        />
        <StatCard
          title="Daily Messages"
          value={guild.stats?.dailyMessages || 0}
        />
        <StatCard
          title="Active Voice"
          value={guild.stats?.activeVoiceUsers || 0}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Channel Activity */}
        {channelData.length > 0 && (
          <div className="h-64">
            <h4 className="font-medium mb-2">Top Channels by Messages</h4>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={channelData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="messages" fill="#3B82F6" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Member Distribution */}
        {users && users.length > 0 && (
          <div className="h-64">
            <h4 className="font-medium mb-2">Recent Members</h4>
            <div className="max-h-48 overflow-y-auto space-y-2">
              {users.slice(0, 8).map((userGuild, index) => (
                <div
                  key={userGuild.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="font-medium">{userGuild.user.username}</span>
                  <span className="text-gray-500">
                    {new Date(userGuild.joinedAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Channel Lists */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <h4 className="font-medium mb-2">
            Text Channels ({guild.textChannels?.length || 0})
          </h4>
          <div className="bg-gray-50 rounded p-3 max-h-32 overflow-y-auto">
            {guild.textChannels?.map((channel: any, index: number) => (
              <div key={index} className="text-sm py-1">
                #{channel.name}
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="font-medium mb-2">
            Voice Channels ({guild.voiceChannels?.length || 0})
          </h4>
          <div className="bg-gray-50 rounded p-3 max-h-32 overflow-y-auto">
            {guild.voiceChannels?.map((channel: any, index: number) => (
              <div key={index} className="text-sm py-1 flex items-center">
                🔊 {channel.name}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
