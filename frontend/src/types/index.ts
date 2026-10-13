// ============================================
// SOGGA Bot - TypeScript Type Definitions
// ============================================

// ==================== USER TYPES ====================

export interface User {
  id: string
  username: { value: string; timestamp: Date }[]
  tag: { value: string; timestamp: Date }[]
  avatar: { value: string; link: string; timestamp: Date }[]
  status: { value: 'online' | 'idle' | 'dnd' | 'offline'; timestamp: Date }[]
  customStatus: { enabled: boolean; text: string; timestamp: Date }[]
  activities: { name: string; type: string; timestamp: Date }[][]
  createdAt: Date
  updatedAt: Date
}

export interface UserStats {
  totalMessages: number
  totalVoiceTime: number // in minutes
  guildsCount: number
  lastSeen: Date
  messagesLast7Days: number
  voiceTimeLast7Days: number
  favoriteGuild?: string
  mostActiveHour: number
}

export interface UserActivity {
  date: Date
  messageCount: number
  voiceMinutes: number
  guildsActive: number
  statusChanges: number
}

// ==================== GUILD TYPES ====================

export interface Guild {
  id: string
  name: { value: string; timestamp: Date }[]
  description: { value: string; timestamp: Date }[]
  textChannels: { id: string; name: string; timestamp: Date }[][]
  voiceChannels: { id: string; name: string; timestamp: Date }[][]
  roles: { id: string; name: string; color: string; timestamp: Date }[][]
  createdAt: Date
  updatedAt: Date
}

export interface GuildStats {
  memberCount: number
  totalMessages: number
  dailyMessages: number
  weeklyMessages: number
  activeVoiceUsers: number
  totalVoiceTime: number
  mostActiveChannel: string
  mostActiveUser: string
  engagementScore: number
}

// ==================== USERGUILD TYPES ====================

export interface UserGuild {
  id: string
  userId: string
  guildId: string
  guildName: { value: string; timestamp: Date }[]
  joinedAt: { date: Date; timestamp: Date }[]
  roles: { id: string; name: string; timestamp: Date }[][]
  createdAt: Date
  updatedAt: Date
}

// ==================== MESSAGE TYPES ====================

export interface Message {
  id: string
  userId: string
  guildId: string
  channelId: string
  channelName: string
  content: string
  hasMedia: boolean
  media: { name: string; link: string; type: string }[]
  timestamp: Date
}

export interface MessageStats {
  total: number
  withMedia: number
  average: number
  peak: number
  peakTime: Date
}

// ==================== VOICE STATE TYPES ====================

export interface VoiceState {
  id: string
  userId: string
  guildId: string
  channelId: string | null
  channelName: string | null
  isActive: boolean
  isMuted: boolean
  isDeafened: boolean
  hasCamera: boolean
  isStreaming: boolean
  streamName: string | null
  timestamp: Date
}

export interface VoiceStats {
  totalTime: number // minutes
  averageSessionLength: number // minutes
  peakConcurrent: number
  mostActiveChannel: string
}

// ==================== CHANGE LOG TYPES ====================

export interface UserLog {
  id: string
  userId: string
  field: string
  oldValue: any
  newValue: any
  timestamp: Date
}

export interface GuildLog {
  id: string
  guildId: string
  field: string
  oldValue: any
  newValue: any
  timestamp: Date
}

export interface UserGuildLog {
  id: string
  userGuildId: string
  field: string
  oldValue: any
  newValue: any
  timestamp: Date
}

// ==================== API RESPONSE TYPES ====================

export interface ApiResponse<T> {
  data: T
  success: boolean
  message?: string
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
  hasMore: boolean
}

export interface PaginationParams {
  page?: number
  limit?: number
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface FilterParams {
  search?: string
  status?: string
  guildId?: string
  userId?: string
  dateFrom?: string
  dateTo?: string
}

// ==================== ANALYTICS TYPES ====================

export interface ActivityHeatmap {
  hour: number // 0-23
  dayOfWeek: number // 0-6 (Sunday-Saturday)
  count: number
}

export interface TrendData {
  date: Date
  value: number
  label: string
}

export interface EngagementScore {
  score: number // 0-100
  breakdown: {
    messageActivity: number
    voiceActivity: number
    consistency: number
    diversity: number
  }
}

export interface ComparisonData {
  label: string
  value: number
  change: number
  changePercent: number
}

// ==================== LIVE DATA TYPES ====================

export interface LiveActivity {
  id: string
  type:
    | 'message'
    | 'voice_join'
    | 'voice_leave'
    | 'status_change'
    | 'guild_join'
    | 'guild_leave'
  userId: string
  username: string
  guildId?: string
  guildName?: string
  description: string
  timestamp: Date
}

export interface LiveStats {
  onlineUsers: number
  activeVoiceUsers: number
  messagesLast10Min: number
  eventsLast10Min: number
}

// ==================== EXPORT TYPES ====================

export interface ExportParams {
  type: 'users' | 'guilds' | 'messages' | 'voice' | 'logs'
  format: 'json' | 'csv' | 'xlsx'
  dateRange?: {
    from: Date
    to: Date
  }
  filters?: FilterParams
}

export interface ExportJob {
  id: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  progress: number // 0-100
  downloadUrl?: string
  error?: string
  createdAt: Date
  completedAt?: Date
}

// ==================== AUTH TYPES ====================

export interface LoginResponse {
  accessToken: string
  refreshToken: string
  expiresIn: number
  user: AuthUser
}

export interface AuthUser {
  id: string
  username: string
  discriminator: string
  avatar: string
  email?: string
  role: 'USER' | 'ADMIN'
}

export interface TokenPayload {
  sub: string // userId
  username: string
  role: 'USER' | 'ADMIN'
  iat: number
  exp: number
}

// ==================== ADMIN TYPES ====================

export interface BotStatus {
  online: boolean
  latency: number // ms
  guilds: number
  users: number
  uptime: number // seconds
  memoryUsage: {
    used: number // MB
    total: number // MB
    percentage: number
  }
}

export interface DatabaseStatus {
  main: {
    connected: boolean
    size: number // MB
    rowCount: number
  }
  latest: {
    connected: boolean
    size: number // MB
    rowCount: number
  }
  live: {
    connected: boolean
    size: number // MB
    rowCount: number
  }
}

export interface SystemMetrics {
  cpu: number // percentage
  memory: number // percentage
  disk: number // percentage
  network: {
    rx: number // MB/s
    tx: number // MB/s
  }
}

export interface RetentionPolicy {
  database: 'main' | 'latest' | 'live'
  tableName: string
  retentionDays: number
  compressionEnabled: boolean
  compressionAfterDays: number
}

// ==================== WEBSOCKET TYPES ====================

export interface WSMessage {
  event: string
  data: any
}

export interface WSUserUpdate {
  userId: string
  field: string
  oldValue: any
  newValue: any
  timestamp: Date
}

export interface WSGuildUpdate {
  guildId: string
  field: string
  oldValue: any
  newValue: any
  timestamp: Date
}

export interface WSLiveActivity {
  activity: LiveActivity
}

// ==================== UI STATE TYPES ====================

export interface SelectOption {
  label: string
  value: string
}

export interface Column<T> {
  key: keyof T
  header: string
  sortable?: boolean
  render?: (value: any, row: T) => React.ReactNode
}

export interface TableState {
  page: number
  limit: number
  sortBy: string
  sortOrder: 'asc' | 'desc'
  filters: FilterParams
}

export interface DateRange {
  from: Date
  to: Date
}

export interface ChartData {
  labels: string[]
  datasets: {
    label: string
    data: number[]
    backgroundColor?: string | string[]
    borderColor?: string
    borderWidth?: number
  }[]
}

// ==================== ERROR TYPES ====================

export interface ApiError {
  message: string
  code: string
  statusCode: number
  errors?: Record<string, string[]>
}

export interface ValidationError {
  field: string
  message: string
}

// ==================== UTILITY TYPES ====================

export type Status = 'online' | 'idle' | 'dnd' | 'offline'
export type Role = 'USER' | 'ADMIN'
export type ExportFormat = 'json' | 'csv' | 'xlsx'
export type TimeRange = '7d' | '30d' | '90d' | 'custom'
export type ViewMode = 'grid' | 'list' | 'table'
export type Theme = 'light' | 'dark' | 'system'
