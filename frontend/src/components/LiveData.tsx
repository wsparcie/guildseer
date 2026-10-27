'use client'

import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '@/lib/api'

export function LiveData() {
  const [selectedGuild, setSelectedGuild] = useState<string | null>(null)

  // Live users data
  const { data: liveUsers } = useQuery({
    queryKey: ['live-users'],
    queryFn: () => api.getLiveUsers(),
    refetchInterval: 10000, // Refresh every 10 seconds
  })

  // Live guild data
  const { data: liveGuild } = useQuery({
    queryKey: ['live-guild', selectedGuild],
    queryFn: () => (selectedGuild ? api.getLiveGuild(selectedGuild) : null),
    enabled: !!selectedGuild,
    refetchInterval: 5000, // Refresh every 5 seconds
  })

  // Get available guilds for selection
  const { data: guilds } = useQuery({
    queryKey: ['guilds'],
    queryFn: () => api.getGuilds(50),
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Live Data</h2>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-sm text-gray-600">Live Updates</span>
          </div>
        </div>
      </div>

      {/* Live Users */}
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold mb-4">
          Active Users ({liveUsers?.length || 0})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {liveUsers?.slice(0, 12).map((user: any) => (
            <div key={user.id} className="bg-gray-50 rounded-lg p-3">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                  <span className="text-sm font-medium text-blue-600">
                    {user.username[0].toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {user.username}
                  </p>
                  <div className="flex items-center space-x-2">
                    <StatusIndicator status={user.status?.value} />
                    <span className="text-xs text-gray-500">
                      {user.status?.value}
                    </span>
                  </div>
                </div>
              </div>
              {user.activities?.length > 0 && (
                <div className="mt-2">
                  <p className="text-xs text-gray-600 truncate">
                    Playing: {user.activities[0].name}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Guild Selector */}
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold mb-4">Guild Live Data</h3>
        <div className="mb-4">
          <select
            className="w-full p-2 border rounded-md"
            value={selectedGuild || ''}
            onChange={(e) => setSelectedGuild(e.target.value || null)}
          >
            <option value="">Select a guild...</option>
            {guilds?.map((guild: any) => (
              <option key={guild.id} value={guild.id}>
                {guild.name?.value}
              </option>
            ))}
          </select>
        </div>

        {selectedGuild && liveGuild && <LiveGuildPanel guild={liveGuild} />}
      </div>
    </div>
  )
}

function LiveGuildPanel({ guild }: { guild: any }) {
  return (
    <div className="space-y-6">
      {/* Guild Info */}
      <div className="bg-blue-50 rounded-lg p-4">
        <h3 className="font-semibold text-lg">{guild.guild?.name?.value}</h3>
        <div className="grid grid-cols-3 gap-4 mt-3">
          <div className="text-center">
            <p className="text-2xl font-bold text-blue-600">
              {guild.activeUsers?.length || 0}
            </p>
            <p className="text-sm text-gray-600">Active in Voice</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-green-600">
              {guild.recentMessages?.length || 0}
            </p>
            <p className="text-sm text-gray-600">Recent Messages</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-purple-600">
              {new Date().toLocaleTimeString()}
            </p>
            <p className="text-sm text-gray-600">Last Update</p>
          </div>
        </div>
      </div>

      {/* Active Voice Users */}
      {guild.activeUsers?.length > 0 && (
        <div>
          <h4 className="font-medium mb-3">Active in Voice Channels</h4>
          <div className="space-y-2">
            {guild.activeUsers.map((voiceState: any, index: number) => (
              <div key={index} className="bg-green-50 rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                      <span className="text-xs font-medium text-green-600">
                        {voiceState.user.username[0].toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-medium">
                        {voiceState.user.username}
                      </p>
                      <p className="text-xs text-gray-500">
                        {voiceState.channelName}
                      </p>
                    </div>
                  </div>
                  <div className="flex space-x-2">
                    {voiceState.isMuted && (
                      <span className="text-red-500">🔇</span>
                    )}
                    {voiceState.isDeafened && (
                      <span className="text-red-500">🔇</span>
                    )}
                    {voiceState.hasCamera && (
                      <span className="text-blue-500">📹</span>
                    )}
                    {voiceState.isStreaming && (
                      <span className="text-purple-500">📡</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Messages */}
      {guild.recentMessages?.length > 0 && (
        <div>
          <h4 className="font-medium mb-3">Recent Messages (Last 5 minutes)</h4>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {guild.recentMessages.slice(0, 20).map((message: any) => (
              <div key={message.id} className="bg-gray-50 rounded p-3">
                <div className="flex items-start space-x-3">
                  <div className="w-6 h-6 bg-gray-200 rounded-full flex items-center justify-center">
                    <span className="text-xs font-medium text-gray-600">
                      {message.user.username[0].toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-medium">
                        {message.user.username}
                      </span>
                      <span className="text-xs text-gray-500">
                        {new Date(message.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-sm text-gray-700 mt-1 truncate">
                      {message.content || '(No content)'}
                    </p>
                    {message.hasMedia && (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-blue-100 text-blue-800 mt-1">
                        📎 Media
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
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
