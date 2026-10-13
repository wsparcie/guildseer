# SOGGA Bot - Implementation Map

This document provides detailed technical specifications and task breakdowns for implementing the strategic overhaul.

---

## PHASE 1: FOUNDATION

### 1.1 Frontend Entry Point Restoration

#### Task 1.1.1: Create Root Layout

**File**: `frontend/src/app/layout.tsx`

```typescript
// Key requirements:
- HTML structure with lang, suppressHydrationWarning
- Font configuration (Geist Sans, Geist Mono)
- Metadata (title, description, OpenGraph)
- Providers: QueryProvider, AuthProvider, ThemeProvider
- Toast notifications container
- Analytics scripts (if needed)
```

**Dependencies**:

- Install missing packages: `next-themes`, `sonner` (toast), `@radix-ui/react-toast`

#### Task 1.1.2: Create Landing/Dashboard Page

**File**: `frontend/src/app/page.tsx`

```typescript
// Options:
Option A: Redirect authenticated users to /dashboard, show landing for public
Option B: Use existing Dashboard component directly as home page

Recommendation: Option A for better UX
- Public: Hero section, features, login CTA
- Authenticated: Auto-redirect to /dashboard
```

#### Task 1.1.3: Define TypeScript Types

**File**: `frontend/src/types/index.ts`

```typescript
// Export all types:
- User, Guild, UserGuild
- Message, VoiceState
- UserLog, GuildLog, UserGuildLog
- API response types (paginated, stats, etc.)
- Auth types (LoginResponse, UserProfile, etc.)

// Generate from Prisma schema or create manually
```

**Script**: Add `npm run generate:types` to auto-generate from OpenAPI/Swagger

#### Task 1.1.4: Error Boundaries

**File**: `frontend/src/components/ErrorBoundary.tsx`

```typescript
// Two levels:
1. Global error boundary (wraps entire app)
2. Component-level boundaries (for specific sections)

// Features:
- Error logging (send to backend or Sentry)
- User-friendly error messages
- Reset/retry functionality
- Development mode: show error stack
```

#### Task 1.1.5: Loading States

**Files**:

- `frontend/src/components/ui/skeleton.tsx`
- `frontend/src/components/LoadingStates.tsx`

```typescript
// Create skeleton loaders for:
- Dashboard cards
- User/guild lists
- Charts
- Live data panels

// Use Suspense boundaries in Next.js 15
```

---

### 1.2 Authentication System

#### Task 1.2.1: Re-enable Backend Auth Module

**File**: `backend/src/app.module.ts`

```typescript
// Uncomment imports:
imports: [
  ConfigModule.forRoot({ ... }),
  AuthModule, // ← Uncomment this
  DatabaseModule,
  DiscordModule,
  ApiModule,
],
```

**File**: `backend/src/modules/auth/auth.module.ts`

```typescript
// Verify configuration:
- PassportModule registration
- JwtModule with proper secret from config
- Discord strategy with correct scopes
- JWT strategy with validation

// Add:
- RefreshTokenStrategy (for token refresh)
- SessionSerializer (if using sessions)
```

#### Task 1.2.2: Implement JWT Guards on API

**File**: `backend/src/modules/api/api.controller.ts`

```typescript
// Add decorator to controller:
@UseGuards(JwtAuthGuard)
@Controller('api')
export class ApiController { ... }

// Public endpoints (mark with @Public()):
- GET /api/health (health check)
- No others should be public

// Rate limit endpoints:
@UseGuards(JwtAuthGuard, ThrottlerGuard)
```

#### Task 1.2.3: Add Refresh Token Flow

**New File**: `backend/src/modules/auth/refresh-token.strategy.ts`

```typescript
// Implement:
- Refresh token generation (7-day expiry)
- Refresh token storage in Redis
- Refresh token validation
- New access token issuance

// Endpoints:
POST /auth/refresh → { accessToken, refreshToken }
```

#### Task 1.2.4: Frontend Auth Context

**File**: `frontend/src/contexts/AuthContext.tsx`

```typescript
// State:
- user: User | null
- isLoading: boolean
- isAuthenticated: boolean

// Methods:
- login() → redirect to Discord OAuth
- logout() → clear tokens, redirect to home
- refreshToken() → get new access token
- fetchUser() → get current user profile

// Token storage: httpOnly cookies (preferred) or localStorage
// Auto-refresh: interceptor to refresh before expiry
```

#### Task 1.2.5: Login Page & OAuth Callback

**Files**:

- `frontend/src/app/login/page.tsx`
- `frontend/src/app/auth/callback/page.tsx`

```typescript
// Login page:
- "Login with Discord" button
- Redirect to: http://localhost:3001/auth/discord

// Callback page:
- Extract code from URL params
- Send to backend: /auth/discord/callback
- Store tokens (cookies or localStorage)
- Redirect to /dashboard
```

#### Task 1.2.6: Protected Route Wrapper

**File**: `frontend/src/components/ProtectedRoute.tsx`

```typescript
// Usage:
<ProtectedRoute>
  <Dashboard />
</ProtectedRoute>

// Features:
- Check authentication status
- Show loading while checking
- Redirect to /login if not authenticated
- Support role-based access (admin routes)
```

#### Task 1.2.7: API Client with Auth

**File**: `frontend/src/lib/api.ts`

```typescript
// Update axios/fetch client:
- Add Authorization header with Bearer token
- Implement token refresh interceptor
- Handle 401 errors (logout user)
- Retry failed requests after token refresh

// Example:
api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
```

---

### 1.3 Multi-Database Implementation

#### Task 1.3.1: Separate Prisma Clients

**Files**:

- `backend/src/modules/database/prisma-main.service.ts`
- `backend/src/modules/database/prisma-latest.service.ts`
- `backend/src/modules/database/prisma-live.service.ts`

```typescript
// Each service:
@Injectable()
export class PrismaMainService extends PrismaClient {
  constructor() {
    super({
      datasources: {
        db: { url: process.env.DATABASE_MAIN_URL },
      },
    })
  }
}

// Register all three in DatabaseModule providers
```

#### Task 1.3.2: Update Database Service

**File**: `backend/src/modules/database/database.service.ts`

```typescript
// Inject all three clients:
constructor(
  @Inject('PRISMA_MAIN') private prismaMain: PrismaMainService,
  @Inject('PRISMA_LATEST') private prismaLatest: PrismaLatestService,
  @Inject('PRISMA_LIVE') private prismaLive: PrismaLiveService,
  private redis: RedisService,
) {}

// Method routing:
- upsertUser() → sogga_latest (current state)
- createUserLog() → sogga_main (historical archive)
- createLiveEvent() → sogga_live (real-time events)
```

#### Task 1.3.3: Data Flow Implementation

**New File**: `backend/src/modules/database/data-flow.service.ts`

```typescript
// Scheduled tasks:
@Cron('*/10 * * * * *') // Every 10 seconds
async syncLiveToLatest() {
  // 1. Read new events from sogga_live
  // 2. Compare with current state in sogga_latest
  // 3. If changed → update sogga_latest + create log in sogga_main
  // 4. Clear processed events from sogga_live (older than 1 hour)
}

@Cron('0 * * * *') // Every hour
async archiveLatestToMain() {
  // 1. Read all change logs from sogga_latest
  // 2. Write to sogga_main for permanent storage
  // 3. Apply TimescaleDB compression policies
}
```

#### Task 1.3.4: Archival Service

**File**: `backend/src/modules/database/archival.service.ts`

```typescript
// Methods:
async archiveMessages(olderThan: Date) {
  // Move from sogga_latest to sogga_main
  // Compress using TimescaleDB
}

async archiveVoiceStates(olderThan: Date) { ... }
async archiveLogs(olderThan: Date) { ... }

// Scheduled:
@Cron('0 2 * * *') // 2 AM daily
async runDailyArchival() {
  await this.archiveMessages(/* 7 days ago */);
  await this.archiveVoiceStates(/* 3 days ago */);
  await this.archiveLogs(/* 14 days ago */);
}
```

#### Task 1.3.5: Update API Service

**File**: `backend/src/modules/api/api.service.ts`

```typescript
// Update methods to use correct database:
- Current user/guild data → sogga_latest
- Historical queries (activity, stats) → sogga_main
- Live data endpoints → sogga_live (with Redis cache)

// Example:
async getUser(userId: string) {
  return this.prismaLatest.user.findUnique({ where: { id: userId } });
}

async getUserActivity(userId: string, from: Date, to: Date) {
  return this.prismaMain.userLog.findMany({
    where: { userId, timestamp: { gte: from, lte: to } }
  });
}
```

#### Task 1.3.6: Database Health Checks

**New File**: `backend/src/modules/database/health.controller.ts`

```typescript
@Controller('health')
export class HealthController {
  @Get('db')
  async checkDatabases() {
    return {
      main: await this.checkConnection(this.prismaMain),
      latest: await this.checkConnection(this.prismaLatest),
      live: await this.checkConnection(this.prismaLive),
      redis: await this.checkRedis(),
    }
  }
}
```

---

### 1.4 Security Hardening

#### Task 1.4.1: Environment Validation

**File**: `backend/src/config/env.validation.ts`

```typescript
import { plainToClass } from 'class-transformer'
import { IsString, IsNumber, validateSync } from 'class-validator'

class EnvironmentVariables {
  @IsString()
  DATABASE_MAIN_URL: string

  @IsString()
  DATABASE_LATEST_URL: string

  @IsString()
  DATABASE_LIVE_URL: string

  @IsString()
  DISCORD_TOKEN: string

  @IsString()
  JWT_SECRET: string

  // ... more validations
}

export function validate(config: Record<string, unknown>) {
  const validatedConfig = plainToClass(EnvironmentVariables, config)
  const errors = validateSync(validatedConfig)
  if (errors.length > 0) {
    throw new Error(errors.toString())
  }
  return validatedConfig
}
```

**File**: `backend/src/app.module.ts`

```typescript
ConfigModule.forRoot({
  isGlobal: true,
  validate, // ← Add this
}),
```

#### Task 1.4.2: Remove Hardcoded Credentials

**Files to update**:

- `.env` → Add to `.gitignore` (if not already)
- Create `.env.example` with placeholder values

**New File**: `.env.example`

```bash
# Database
DATABASE_MAIN_URL=postgresql://user:password@localhost:5432/sogga_main
DATABASE_LATEST_URL=postgresql://user:password@localhost:5433/sogga_latest
DATABASE_LIVE_URL=postgresql://user:password@localhost:5434/sogga_live

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# Discord
DISCORD_TOKEN=your_discord_bot_token_here
DISCORD_CLIENT_ID=your_client_id_here
DISCORD_CLIENT_SECRET=your_client_secret_here

# JWT
JWT_SECRET=generate_a_random_secret_with_openssl_rand_base64_32

# App
PORT=3001
FRONTEND_URL=http://localhost:3000
NODE_ENV=development
```

**Task**: Generate secure secrets

```bash
# JWT_SECRET
openssl rand -base64 32

# Document in README.md how to set up environment variables
```

#### Task 1.4.3: Rate Limiting

**Install**: `@nestjs/throttler`

**File**: `backend/src/app.module.ts`

```typescript
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';

@Module({
  imports: [
    ThrottlerModule.forRoot({
      ttl: 60,
      limit: 600, // 600 requests per 60 seconds = 10 req/sec
    }),
    // ... other imports
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
```

**Customize per route**:

```typescript
@Throttle(10, 60) // 10 requests per 60 seconds
@Post('expensive-operation')
async expensiveOperation() { ... }
```

#### Task 1.4.4: Helmet & CORS

**Install**: `@fastify/helmet`, `@fastify/cors`

**File**: `backend/src/main.ts`

```typescript
import helmet from '@fastify/helmet'
import cors from '@fastify/cors'

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  )

  // Helmet (security headers)
  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: [`'self'`],
        styleSrc: [`'self'`, `'unsafe-inline'`],
        imgSrc: [`'self'`, 'data:', 'https://cdn.discordapp.com'],
        scriptSrc: [`'self'`],
      },
    },
  })

  // CORS
  await app.register(cors, {
    origin: process.env.FRONTEND_URL,
    credentials: true,
  })

  // ... rest of bootstrap
}
```

#### Task 1.4.5: Input Validation

**Install**: `class-validator`, `class-transformer`

**Example DTO**: `backend/src/modules/api/dto/get-user-activity.dto.ts`

```typescript
import { IsDateString, IsOptional } from 'class-validator'

export class GetUserActivityDto {
  @IsDateString()
  @IsOptional()
  from?: string

  @IsDateString()
  @IsOptional()
  to?: string
}
```

**Usage in controller**:

```typescript
@Get('users/:userId/activity')
async getUserActivity(
  @Param('userId') userId: string,
  @Query() dto: GetUserActivityDto,
) { ... }
```

**Enable global validation pipe**:

```typescript
// main.ts
app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true, // Strip unknown properties
    forbidNonWhitelisted: true, // Throw error if unknown properties
    transform: true, // Auto-transform payloads to DTO types
  }),
)
```

---

## PHASE 2: ENHANCEMENT

### 2.1 Frontend Overhaul

#### Task 2.1.1: Design System Setup

**Install**:

- `shadcn/ui` CLI: `npx shadcn-ui@latest init`
- Components: `npx shadcn-ui@latest add button card input select table dropdown-menu avatar badge separator`

**File**: `frontend/tailwind.config.js`

```javascript
// Add custom theme colors, spacing, animations
// Use design tokens for consistency
```

**File**: `frontend/src/styles/globals.css`

```css
/* Define CSS variables for theming */
@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222.2 84% 4.9%;
    /* ... more theme variables */
  }

  .dark {
    --background: 222.2 84% 4.9%;
    --foreground: 210 40% 98%;
    /* ... dark theme variables */
  }
}
```

#### Task 2.1.2: Navigation Layout

**File**: `frontend/src/components/Navigation.tsx`

```typescript
// Sidebar navigation:
- Logo/branding
- Navigation links (Dashboard, Users, Guilds, Live, Admin)
- User menu dropdown (profile, settings, logout)
- Theme toggle
- Collapsible on mobile

// Use Radix UI Dropdown Menu + shadcn/ui components
```

**File**: `frontend/src/app/layout.tsx`

```typescript
// Update to include Navigation:
<body>
  <AuthProvider>
    <ThemeProvider>
      <QueryProvider>
        {isAuthenticated ? (
          <div className="flex">
            <Navigation />
            <main className="flex-1">{children}</main>
          </div>
        ) : (
          <main>{children}</main>
        )}
        <Toaster />
      </QueryProvider>
    </ThemeProvider>
  </AuthProvider>
</body>
```

#### Task 2.1.3: Dashboard Redesign

**File**: `frontend/src/app/dashboard/page.tsx`

```typescript
// New layout:
┌─────────────────────────────────────────┐
│  Welcome back, {username}               │
│  Last seen: {timestamp}                 │
├─────────────────────────────────────────┤
│  ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐│
│  │Total │  │Active│  │Guilds│  │Msgs  ││
│  │Users │  │Users │  │      │  │Today ││
│  └──────┘  └──────┘  └──────┘  └──────┘│
├─────────────────────────────────────────┤
│  Activity Chart (7 days)                │
│  ┌─────────────────────────────────────┐│
│  │ [Line chart: users/messages/voice] ││
│  └─────────────────────────────────────┘│
├─────────────────────────────────────────┤
│  Recent Activity          Top Guilds    │
│  ┌───────────────┐      ┌─────────────┐│
│  │ • User joined │      │ Guild A     ││
│  │ • New message │      │ Guild B     ││
│  │ • Voice start │      │ Guild C     ││
│  └───────────────┘      └─────────────┘│
└─────────────────────────────────────────┘

// Features:
- Real-time stats updates (via WebSocket later)
- Chart with recharts (messages, active users, voice time)
- Quick actions (export data, view reports)
```

#### Task 2.1.4: Users Page Enhancement

**File**: `frontend/src/app/users/page.tsx`

```typescript
// Features:
- Search bar (by username, tag, ID)
- Filters: status (online/offline), activity type, guild membership
- Sorting: name, join date, activity level
- Pagination: 50 users per page
- Table with columns: Avatar, Username, Tag, Status, Guilds, Last Seen
- Click row → navigate to /users/[userId]

// Use shadcn/ui Table + Input + Select
```

**File**: `frontend/src/app/users/[userId]/page.tsx`

```typescript
// User detail page:
- Header: Avatar, Username, Tag, Status badge
- Tabs: Overview, Activity, Guilds, Messages, Voice
- Overview: Key stats, created date, total guilds
- Activity: Timeline chart (7/30/90 days selector)
- Guilds: List of guilds with roles
- Messages: Recent messages with links
- Voice: Voice time breakdown by channel
- Export button (JSON/CSV)
```

#### Task 2.1.5: Guilds Page Enhancement

**File**: `frontend/src/app/guilds/page.tsx`

```typescript
// Similar to users page:
- Search, filter, sort
- Grid or list view toggle
- Cards showing: Guild icon, name, member count, message count
- Click → navigate to /guilds/[guildId]
```

**File**: `frontend/src/app/guilds/[guildId]/page.tsx`

```typescript
// Guild detail page:
- Header: Icon, Name, Description
- Tabs: Overview, Channels, Members, Activity
- Overview: Stats grid, member growth chart
- Channels: List of text/voice channels with stats
  - Click channel → view messages or voice logs
- Members: Searchable table with roles
- Activity: Heatmap of activity by hour/day
```

#### Task 2.1.6: Data Export

**File**: `frontend/src/components/ExportDataDialog.tsx`

```typescript
// Dialog with options:
- Format: JSON, CSV, Excel (xlsx)
- Data type: Users, Guilds, Messages, Voice States, Logs
- Date range: Last 7/30/90 days, custom range
- Filters: specific users/guilds
- Download button

// Implementation:
- Frontend generates file from API data (small datasets)
- Backend endpoint for large exports: POST /api/export (generate link)
```

**Backend endpoint**:

```typescript
@Post('export')
async createExport(@Body() dto: CreateExportDto, @Req() req) {
  // Generate export job ID
  // Queue background job to generate file
  // Return job ID for polling status
  return { jobId, status: 'processing' };
}

@Get('export/:jobId')
async getExportStatus(@Param('jobId') jobId: string) {
  // Check job status
  // Return download URL when ready
}
```

#### Task 2.1.7: Admin Panel

**File**: `frontend/src/app/admin/page.tsx`

```typescript
// Admin-only features (check user role):
- Bot status (online, latency, guilds connected)
- Database stats (size, row counts)
- System metrics (CPU, memory, disk)
- Manage retention policies
- View error logs
- Trigger manual syncs
- User management (ban/unban, delete data)

// Protect with role check:
if (user.role !== 'ADMIN') {
  redirect('/dashboard');
}
```

---

### 2.2 Real-Time Features

#### Task 2.2.1: WebSocket Gateway Setup

**Install**: `@nestjs/websockets`, `@nestjs/platform-socket.io`

**File**: `backend/src/modules/websocket/websocket.module.ts`

```typescript
@Module({
  providers: [WebSocketGateway],
  exports: [WebSocketGateway],
})
export class WebSocketModule {}
```

**File**: `backend/src/modules/websocket/websocket.gateway.ts`

```typescript
@WebSocketGateway({
  cors: { origin: process.env.FRONTEND_URL },
  namespace: '/live',
})
export class WebSocketGateway {
  @WebSocketServer()
  server: Server

  // Events to emit:
  emitUserUpdate(userId: string, data: any) {
    this.server.emit(`user:${userId}:update`, data)
  }

  emitGuildUpdate(guildId: string, data: any) {
    this.server.emit(`guild:${guildId}:update`, data)
  }

  emitLiveActivity(activity: any) {
    this.server.emit('live:activity', activity)
  }

  // Client subscriptions:
  @SubscribeMessage('subscribe:user')
  handleSubscribeUser(
    @MessageBody() userId: string,
    @ConnectedSocket() client: Socket,
  ) {
    client.join(`user:${userId}`)
  }

  @SubscribeMessage('subscribe:guild')
  handleSubscribeGuild(
    @MessageBody() guildId: string,
    @ConnectedSocket() client: Socket,
  ) {
    client.join(`guild:${guildId}`)
  }
}
```

#### Task 2.2.2: Integrate WebSocket with Discord Gateway

**File**: `backend/src/modules/discord/discord.gateway.ts`

```typescript
// Inject WebSocketGateway:
constructor(
  private databaseService: DatabaseService,
  private websocketGateway: WebSocketGateway, // ← Add this
) {}

// Emit events on Discord events:
@On('presenceUpdate')
async onPresenceUpdate(oldPresence: Presence, newPresence: Presence) {
  // ... sync logic ...

  // Emit to WebSocket clients:
  this.websocketGateway.emitUserUpdate(newPresence.userId, {
    status: newPresence.status,
    activities: newPresence.activities,
  });
}
```

#### Task 2.2.3: Frontend WebSocket Client

**Install**: `socket.io-client`

**File**: `frontend/src/hooks/useWebSocket.ts`

```typescript
import { io, Socket } from 'socket.io-client'
import { useEffect, useRef } from 'react'

export function useWebSocket() {
  const socketRef = useRef<Socket>()

  useEffect(() => {
    socketRef.current = io('http://localhost:3001/live', {
      auth: { token: getAccessToken() },
    })

    return () => {
      socketRef.current?.disconnect()
    }
  }, [])

  return socketRef.current
}

export function useUserSubscription(
  userId: string,
  onUpdate: (data: any) => void,
) {
  const socket = useWebSocket()

  useEffect(() => {
    if (!socket) return

    socket.emit('subscribe:user', userId)
    socket.on(`user:${userId}:update`, onUpdate)

    return () => {
      socket.off(`user:${userId}:update`, onUpdate)
    }
  }, [socket, userId, onUpdate])
}
```

#### Task 2.2.4: Live Dashboard Component

**File**: `frontend/src/components/LiveDashboard.tsx`

```typescript
// Update existing LiveData component:
- Use WebSocket instead of polling
- Show connection status indicator
- Display live activity feed (scrolling list)
- Highlight changes (flash animation)
- "Pause updates" toggle for user control

export function LiveDashboard() {
  const socket = useWebSocket();
  const [activities, setActivities] = useState<Activity[]>([]);

  useEffect(() => {
    if (!socket) return;

    socket.on('live:activity', (activity) => {
      setActivities((prev) => [activity, ...prev].slice(0, 50));
    });

    return () => {
      socket.off('live:activity');
    };
  }, [socket]);

  return (
    <div>
      <ConnectionStatus socket={socket} />
      <ActivityFeed activities={activities} />
    </div>
  );
}
```

---

### 2.3 Data Optimization

#### Task 2.3.1: Message Filtering

**File**: `backend/src/modules/discord/discord.service.ts`

```typescript
// In trackMessage method:
async trackMessage(message: Message) {
  // Skip if:
  if (message.author.bot) return; // Bot messages
  if (message.content.length < 3) return; // Too short
  if (this.isSpam(message)) return; // Spam detection

  // Store only meaningful messages
  await this.databaseService.createMessage({ ... });
}

private isSpam(message: Message): boolean {
  // Simple spam detection:
  // - Same content repeated within 5 seconds
  // - Too many messages from same user in short time
  // - Known spam patterns
  return false; // Implement logic
}
```

#### Task 2.3.2: Voice State Deduplication

**File**: `backend/src/modules/discord/discord.service.ts`

```typescript
// In trackVoiceState method:
async trackVoiceState(oldState: VoiceState, newState: VoiceState) {
  // Only track significant changes:
  const hasChanged =
    oldState.channelId !== newState.channelId ||
    oldState.mute !== newState.mute ||
    oldState.deaf !== newState.deaf ||
    oldState.streaming !== newState.streaming ||
    oldState.selfVideo !== newState.selfVideo;

  if (!hasChanged) return; // Skip if no change

  await this.databaseService.createVoiceState({ ... });
}
```

#### Task 2.3.3: User Logging Sampling

**File**: `backend/src/modules/database/database.service.ts`

```typescript
// In change logging:
private shouldLogChange(field: string, userId: string): boolean {
  // High-frequency fields: sample randomly
  const highFrequencyFields = ['status', 'activities'];
  if (highFrequencyFields.includes(field)) {
    // Sample 10% of changes
    return Math.random() < 0.1;
  }

  // Low-frequency fields: always log
  return true;
}

async upsertUser(data: UserData) {
  // ... detect changes ...

  for (const change of changes) {
    if (this.shouldLogChange(change.field, data.id)) {
      await this.prismaMain.userLog.create({ data: change });
    }
  }
}
```

#### Task 2.3.4: Daily Summaries

**New File**: `backend/src/modules/database/summary.service.ts`

```typescript
@Injectable()
export class SummaryService {
  @Cron('0 0 * * *') // Midnight daily
  async generateDailySummaries() {
    const yesterday = subDays(new Date(), 1)

    // User summaries:
    await this.createUserDailySummaries(yesterday)

    // Guild summaries:
    await this.createGuildDailySummaries(yesterday)

    // Delete raw logs older than 7 days (keep summaries):
    await this.cleanupRawLogs(subDays(new Date(), 7))
  }

  private async createUserDailySummaries(date: Date) {
    // Aggregate per user:
    // - Total messages sent
    // - Total voice time
    // - Guilds active in
    // - Status distribution (online %, offline %, etc.)
    // Store in UserDailySummary table
  }
}
```

**New Prisma model**: `schema.prisma`

```prisma
model UserDailySummary {
  id            String   @id @default(cuid())
  userId        String
  date          DateTime @db.Date
  messageCount  Int      @default(0)
  voiceMinutes  Int      @default(0)
  guildsActive  Int      @default(0)
  statusOnlinePercent Float @default(0)

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, date])
  @@index([date])
}

model GuildDailySummary {
  id            String   @id @default(cuid())
  guildId       String
  date          DateTime @db.Date
  messageCount  Int      @default(0)
  activeUsers   Int      @default(0)
  voiceMinutes  Int      @default(0)

  guild Guild @relation(fields: [guildId], references: [id], onDelete: Cascade)

  @@unique([guildId, date])
  @@index([date])
}
```

#### Task 2.3.5: TimescaleDB Compression

**File**: `backend/src/modules/database/prisma.service.ts`

```typescript
// After creating hypertables, add compression policies:
async enableCompression() {
  await this.$executeRawUnsafe(`
    ALTER TABLE messages SET (
      timescaledb.compress,
      timescaledb.compress_segmentby = 'user_id, guild_id'
    );

    SELECT add_compression_policy('messages', INTERVAL '7 days');
  `);

  // Same for voice_states, logs, etc.
}
```

---

### 2.4 Advanced Analytics

#### Task 2.4.1: Activity Heatmap

**Component**: `frontend/src/components/analytics/ActivityHeatmap.tsx`

```typescript
// Heatmap showing activity by:
// X-axis: Hour of day (0-23)
// Y-axis: Day of week (Mon-Sun)
// Color: Activity level (messages + voice time)

// Use visx or recharts with custom heatmap
// Data: aggregated from backend endpoint
```

**Backend endpoint**:

```typescript
@Get('analytics/heatmap')
async getActivityHeatmap(@Query() dto: HeatmapQueryDto) {
  // Aggregate messages + voice states by hour and day of week
  // Return 7x24 matrix with activity counts
}
```

#### Task 2.4.2: Engagement Scores

**File**: `backend/src/modules/analytics/engagement.service.ts`

```typescript
// Calculate engagement score for users/guilds:
calculateUserEngagementScore(userId: string): number {
  // Factors:
  // - Messages per day (weight: 0.3)
  // - Voice time per day (weight: 0.3)
  // - Guilds active in (weight: 0.2)
  // - Consistency (days active vs total days) (weight: 0.2)

  // Return score 0-100
}

calculateGuildEngagementScore(guildId: string): number {
  // Factors:
  // - Active users ratio (weight: 0.4)
  // - Messages per member per day (weight: 0.3)
  // - Voice activity (weight: 0.3)

  // Return score 0-100
}
```

**Frontend**: Display engagement score prominently on user/guild pages

#### Task 2.4.3: Trend Analysis

**Backend**: Create continuous aggregates with TimescaleDB

```sql
-- Hourly message counts
CREATE MATERIALIZED VIEW messages_hourly
WITH (timescaledb.continuous) AS
SELECT
  time_bucket('1 hour', timestamp) AS bucket,
  guild_id,
  COUNT(*) AS message_count
FROM messages
GROUP BY bucket, guild_id;

-- Daily active users
CREATE MATERIALIZED VIEW active_users_daily
WITH (timescaledb.continuous) AS
SELECT
  time_bucket('1 day', timestamp) AS bucket,
  guild_id,
  COUNT(DISTINCT user_id) AS active_users
FROM messages
GROUP BY bucket, guild_id;
```

**Frontend**: Show trend charts with growth rates

---

## PHASE 3: PRODUCTION

### 3.1 Testing & Quality

#### Task 3.1.1: Backend Integration Tests

**File**: `backend/test/integration/api.e2e-spec.ts`

```typescript
describe('API Endpoints (e2e)', () => {
  let app: INestApplication
  let accessToken: string

  beforeAll(async () => {
    // Set up test database
    // Create test user and authenticate
  })

  it('/api/users (GET)', () => {
    return request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect((res) => {
        expect(res.body).toHaveProperty('users')
        expect(Array.isArray(res.body.users)).toBe(true)
      })
  })

  // Test all endpoints...
})
```

#### Task 3.1.2: Frontend E2E Tests

**Install**: `@playwright/test`

**File**: `frontend/tests/e2e/dashboard.spec.ts`

```typescript
import { test, expect } from '@playwright/test'

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    // Log in
    await page.goto('http://localhost:3000/login')
    await page.click('text=Login with Discord')
    // ... handle OAuth flow in test ...
  })

  test('displays overview stats', async ({ page }) => {
    await page.goto('http://localhost:3000/dashboard')

    await expect(page.locator('text=Total Users')).toBeVisible()
    await expect(page.locator('text=Total Guilds')).toBeVisible()
  })

  test('navigates to users page', async ({ page }) => {
    await page.goto('http://localhost:3000/dashboard')
    await page.click('text=Users')

    await expect(page).toHaveURL('/users')
    await expect(page.locator('input[placeholder*="Search"]')).toBeVisible()
  })
})
```

#### Task 3.1.3: Load Testing

**Install**: `k6` (https://k6.io/)

**File**: `tests/load/api-load-test.js`

```javascript
import http from 'k6/http'
import { check, sleep } from 'k6'

export let options = {
  stages: [
    { duration: '2m', target: 100 }, // Ramp up to 100 users
    { duration: '5m', target: 100 }, // Stay at 100 users
    { duration: '2m', target: 0 }, // Ramp down
  ],
}

export default function () {
  const res = http.get('http://localhost:3001/api/users', {
    headers: { Authorization: `Bearer ${__ENV.ACCESS_TOKEN}` },
  })

  check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 200ms': (r) => r.timings.duration < 200,
  })

  sleep(1)
}
```

**Run**: `k6 run tests/load/api-load-test.js`

#### Task 3.1.4: Security Scanning

```bash
# Backend
cd backend
npm audit --production
npm audit fix

# Use Snyk for deeper scanning:
npx snyk test

# Frontend
cd frontend
npm audit --production
npm audit fix
```

**Add to CI/CD**: Fail build if high/critical vulnerabilities found

---

### 3.2 DevOps & Deployment

#### Task 3.2.1: Docker Multi-Stage Builds

**File**: `backend/Dockerfile`

```dockerfile
# Builder stage
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
RUN npm prune --production

# Production stage
FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./
EXPOSE 3001
CMD ["node", "dist/main.js"]
```

**File**: `frontend/Dockerfile`

```dockerfile
# Builder stage
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Production stage
FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/public ./public
EXPOSE 3000
CMD ["npm", "start"]
```

#### Task 3.2.2: Kubernetes Manifests

**File**: `k8s/backend-deployment.yaml`

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: sogga-backend
spec:
  replicas: 2
  selector:
    matchLabels:
      app: sogga-backend
  template:
    metadata:
      labels:
        app: sogga-backend
    spec:
      containers:
        - name: backend
          image: sogga-backend:latest
          ports:
            - containerPort: 3001
          env:
            - name: DATABASE_MAIN_URL
              valueFrom:
                secretKeyRef:
                  name: sogga-secrets
                  key: database-main-url
            - name: JWT_SECRET
              valueFrom:
                secretKeyRef:
                  name: sogga-secrets
                  key: jwt-secret
          resources:
            requests:
              memory: '512Mi'
              cpu: '500m'
            limits:
              memory: '1Gi'
              cpu: '1000m'
          livenessProbe:
            httpGet:
              path: /health
              port: 3001
            initialDelaySeconds: 30
            periodSeconds: 10
          readinessProbe:
            httpGet:
              path: /health/ready
              port: 3001
            initialDelaySeconds: 10
            periodSeconds: 5
```

**File**: `k8s/backend-service.yaml`

```yaml
apiVersion: v1
kind: Service
metadata:
  name: sogga-backend
spec:
  selector:
    app: sogga-backend
  ports:
    - port: 3001
      targetPort: 3001
  type: ClusterIP
```

**Similar manifests for**: frontend, databases, redis, ingress

#### Task 3.2.3: GitHub Actions CI/CD

**File**: `.github/workflows/ci.yml`

```yaml
name: CI/CD Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

jobs:
  test-backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
      - name: Install dependencies
        working-directory: ./backend
        run: npm ci
      - name: Run tests
        working-directory: ./backend
        run: npm test
      - name: Security audit
        working-directory: ./backend
        run: npm audit --production

  test-frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
      - name: Install dependencies
        working-directory: ./frontend
        run: npm ci
      - name: Run tests
        working-directory: ./frontend
        run: npm test
      - name: Build
        working-directory: ./frontend
        run: npm run build

  build-and-push:
    needs: [test-backend, test-frontend]
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Build and push Docker images
        # ... Docker build and push to registry ...

  deploy:
    needs: build-and-push
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to Kubernetes
        # ... kubectl apply or Helm deployment ...
```

#### Task 3.2.4: Database Migrations

**File**: `backend/src/scripts/migrate.ts`

```typescript
// Automated migration script:
async function runMigrations() {
  // Run Prisma migrations on all three databases:
  await execSync('DATABASE_URL=$DATABASE_MAIN_URL npx prisma migrate deploy')
  await execSync('DATABASE_URL=$DATABASE_LATEST_URL npx prisma migrate deploy')
  await execSync('DATABASE_URL=$DATABASE_LIVE_URL npx prisma migrate deploy')
}
```

**Add to CI/CD**: Run migrations before deploying new version

---

### 3.3 Monitoring & Observability

#### Task 3.3.1: Prometheus Metrics

**Install**: `@willsoto/nestjs-prometheus`

**File**: `backend/src/modules/monitoring/monitoring.module.ts`

```typescript
import { PrometheusModule } from '@willsoto/nestjs-prometheus'

@Module({
  imports: [
    PrometheusModule.register({
      defaultMetrics: { enabled: true },
      path: '/metrics',
    }),
  ],
})
export class MonitoringModule {}
```

**Custom metrics**:

```typescript
import { Counter, Histogram } from 'prom-client'

@Injectable()
export class MetricsService {
  private requestCounter = new Counter({
    name: 'api_requests_total',
    help: 'Total number of API requests',
    labelNames: ['method', 'endpoint', 'status'],
  })

  private discordEventsCounter = new Counter({
    name: 'discord_events_total',
    help: 'Total number of Discord events processed',
    labelNames: ['event_type'],
  })

  incrementRequest(method: string, endpoint: string, status: number) {
    this.requestCounter.inc({ method, endpoint, status })
  }

  incrementDiscordEvent(eventType: string) {
    this.discordEventsCounter.inc({ event_type: eventType })
  }
}
```

#### Task 3.3.2: Grafana Dashboards

**File**: `grafana/dashboards/sogga-overview.json`

```json
{
  "dashboard": {
    "title": "SOGGA Bot Overview",
    "panels": [
      {
        "title": "API Request Rate",
        "targets": [
          {
            "expr": "rate(api_requests_total[5m])"
          }
        ]
      },
      {
        "title": "Discord Events Rate",
        "targets": [
          {
            "expr": "rate(discord_events_total[5m])"
          }
        ]
      },
      {
        "title": "Database Connections",
        "targets": [
          {
            "expr": "pg_stat_database_numbackends"
          }
        ]
      },
      {
        "title": "Memory Usage",
        "targets": [
          {
            "expr": "process_resident_memory_bytes"
          }
        ]
      }
    ]
  }
}
```

#### Task 3.3.3: Winston Logging

**Install**: `winston`, `nest-winston`

**File**: `backend/src/main.ts`

```typescript
import { WinstonModule } from 'nest-winston'
import * as winston from 'winston'

const app = await NestFactory.create(AppModule, {
  logger: WinstonModule.createLogger({
    transports: [
      new winston.transports.Console({
        format: winston.format.combine(
          winston.format.timestamp(),
          winston.format.colorize(),
          winston.format.printf(({ timestamp, level, message, ...meta }) => {
            return `${timestamp} [${level}]: ${message} ${JSON.stringify(meta)}`
          }),
        ),
      }),
      new winston.transports.File({
        filename: 'logs/error.log',
        level: 'error',
        format: winston.format.json(),
      }),
      new winston.transports.File({
        filename: 'logs/combined.log',
        format: winston.format.json(),
      }),
    ],
  }),
})
```

#### Task 3.3.4: Error Tracking (Sentry)

**Install**: `@sentry/nestjs`, `@sentry/nextjs`

**Backend**: `backend/src/main.ts`

```typescript
import * as Sentry from '@sentry/nestjs'

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
})
```

**Frontend**: `frontend/sentry.client.config.ts`

```typescript
import * as Sentry from '@sentry/nextjs'

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 0.1,
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
})
```

---

## SUMMARY

This implementation map provides step-by-step instructions for:

- **34 major tasks** across 3 phases
- Complete technical specifications
- Code examples and file structures
- Configuration and deployment guides

Each task is designed to be independently implementable while building toward the complete system architecture defined in the strategy document.
