# SOGGA Bot - Quick Start Action Plan

This is your immediate action checklist. Start here and work through the tasks in order.

---

## 🚨 CRITICAL FIXES (Do These First)

### 1. Security: Remove Exposed Credentials (30 minutes)

**Why**: Your Discord token and secrets are currently exposed in `.env`

```bash
# Add .env to .gitignore (if not already)
echo ".env" >> .gitignore

# Remove from git history (if already committed)
git filter-branch --force --index-filter \
  "git rm --cached --ignore-unmatch backend/.env" \
  --prune-empty --tag-name-filter cat -- --all

# Create .env.example template
cp backend/.env backend/.env.example

# Replace all sensitive values in .env.example with placeholders:
# - DISCORD_TOKEN=your_bot_token_here
# - JWT_SECRET=run_openssl_rand_base64_32_to_generate
# etc.

# Generate new JWT secret
openssl rand -base64 32
# Update your local .env with this new secret
```

---

## 🏗️ FOUNDATION TASKS (Week 1)

### 2. Restore Frontend Entry Point (2 hours)

**Status**: CRITICAL - Frontend is currently broken (no app/layout.tsx, app/page.tsx)

#### Step 2.1: Create root layout

```bash
cd frontend/src
```

**File**: `app/layout.tsx`

```typescript
import type { Metadata } from 'next'
import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'
import './globals.css'
import QueryProvider from '@/components/QueryProvider'

export const metadata: Metadata = {
  title: 'SOGGA Bot - Discord Analytics',
  description: 'Centralized Discord analytics platform',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${GeistSans.variable} ${GeistMono.variable} antialiased`}>
        <QueryProvider>
          {children}
        </QueryProvider>
      </body>
    </html>
  )
}
```

**File**: `app/globals.css`

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222.2 84% 4.9%;
    --card: 0 0% 100%;
    --card-foreground: 222.2 84% 4.9%;
    --primary: 222.2 47.4% 11.2%;
    --primary-foreground: 210 40% 98%;
  }
}

body {
  color: rgb(var(--foreground));
  background: rgb(var(--background));
}
```

#### Step 2.2: Create home page

**File**: `app/page.tsx`

```typescript
import Dashboard from '@/components/Dashboard'

export default function Home() {
  return <Dashboard />
}
```

**Test**:

```bash
cd frontend
npm run dev
# Visit http://localhost:3000
```

---

### 3. Define TypeScript Types (1 hour)

**File**: `frontend/src/types/index.ts`

```typescript
// User types
export interface User {
  id: string
  username: { value: string; timestamp: Date }[]
  tag: { value: string; timestamp: Date }[]
  avatar: { value: string; link: string; timestamp: Date }[]
  status: { value: string; timestamp: Date }[]
  customStatus: { enabled: boolean; text: string; timestamp: Date }[]
  activities: { name: string; timestamp: Date }[][]
  createdAt: Date
  updatedAt: Date
}

// Guild types
export interface Guild {
  id: string
  name: { value: string; timestamp: Date }[]
  description: { value: string; timestamp: Date }[]
  textChannels: { id: string; name: string; timestamp: Date }[][]
  voiceChannels: { id: string; name: string; timestamp: Date }[][]
  roles: { id: string; name: string; timestamp: Date }[][]
  createdAt: Date
  updatedAt: Date
}

// UserGuild types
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

// Activity types
export interface Message {
  id: string
  userId: string
  guildId: string
  channelId: string
  channelName: string
  content: string
  hasMedia: boolean
  media: { name: string; link: string }[]
  timestamp: Date
}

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

// API response types
export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
}

export interface UserStats {
  totalMessages: number
  totalVoiceTime: number
  guildsCount: number
  lastSeen: Date
}

export interface GuildStats {
  memberCount: number
  totalMessages: number
  dailyMessages: number
  activeVoiceUsers: number
}
```

---

### 4. Add Error Boundaries (1 hour)

**File**: `frontend/src/components/ErrorBoundary.tsx`

```typescript
'use client'

import { Component, ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: any) {
    console.error('Error caught by boundary:', error, errorInfo)
    // TODO: Send to error tracking service (Sentry)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center min-h-screen p-4">
          <Card className="p-6 max-w-md">
            <h2 className="text-xl font-bold text-red-600 mb-2">
              Something went wrong
            </h2>
            <p className="text-gray-600 mb-4">
              {this.state.error?.message || 'An unexpected error occurred'}
            </p>
            <Button
              onClick={() => this.setState({ hasError: false, error: null })}
            >
              Try again
            </Button>
          </Card>
        </div>
      )
    }

    return this.props.children
  }
}
```

**Update layout to use it**:

```typescript
// app/layout.tsx
import { ErrorBoundary } from '@/components/ErrorBoundary'

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ErrorBoundary>
          <QueryProvider>
            {children}
          </QueryProvider>
        </ErrorBoundary>
      </body>
    </html>
  )
}
```

---

### 5. Add Loading States (1 hour)

**File**: `frontend/src/components/ui/skeleton.tsx`

```typescript
import { cn } from '@/lib/utils'

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-md bg-gray-200', className)}
      {...props}
    />
  )
}
```

**File**: `frontend/src/components/LoadingStates.tsx`

```typescript
import { Skeleton } from '@/components/ui/skeleton'
import { Card } from '@/components/ui/card'

export function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="p-4">
            <Skeleton className="h-4 w-24 mb-2" />
            <Skeleton className="h-8 w-16" />
          </Card>
        ))}
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  )
}

export function UserListSkeleton() {
  return (
    <div className="space-y-2">
      {[...Array(10)].map((_, i) => (
        <div key={i} className="flex items-center space-x-4 p-4 border rounded">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-2 flex-1">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  )
}
```

**Use in components**:

```typescript
// Example: Dashboard.tsx
import { DashboardSkeleton } from '@/components/LoadingStates'

export default function Dashboard() {
  const { data, isLoading } = useQuery({ ... })

  if (isLoading) return <DashboardSkeleton />

  return <div>... actual content ...</div>
}
```

---

### 6. Re-enable Authentication (2 hours)

#### Step 6.1: Uncomment auth module

**File**: `backend/src/app.module.ts`

```typescript
import { AuthModule } from './modules/auth/auth.module'; // Uncomment

@Module({
  imports: [
    ConfigModule.forRoot({ ... }),
    AuthModule, // ← Uncomment this line
    DatabaseModule,
    DiscordModule,
    ApiModule,
  ],
})
```

#### Step 6.2: Add JWT guard to API

**File**: `backend/src/modules/api/api.controller.ts`

```typescript
import { UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'

@UseGuards(JwtAuthGuard) // ← Add this
@Controller('api')
export class ApiController {
  // ... existing endpoints
}
```

#### Step 6.3: Test authentication

```bash
cd backend
npm run start:dev

# Test without token (should fail):
curl http://localhost:3001/api/users
# Expected: 401 Unauthorized

# Test login flow:
# 1. Open browser: http://localhost:3001/auth/discord
# 2. Authorize with Discord
# 3. Copy the access token from response
# 4. Test with token:
curl -H "Authorization: Bearer YOUR_TOKEN" http://localhost:3001/api/users
# Expected: 200 OK with users data
```

---

### 7. Environment Configuration (30 minutes)

#### Step 7.1: Create environment validation

**File**: `backend/src/config/env.validation.ts`

```typescript
import { plainToClass } from 'class-transformer'
import { IsString, IsNumber, IsEnum, validateSync } from 'class-validator'

enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

class EnvironmentVariables {
  @IsEnum(Environment)
  NODE_ENV: Environment

  @IsNumber()
  PORT: number

  @IsString()
  DATABASE_MAIN_URL: string

  @IsString()
  DATABASE_LATEST_URL: string

  @IsString()
  DATABASE_LIVE_URL: string

  @IsString()
  REDIS_HOST: string

  @IsNumber()
  REDIS_PORT: number

  @IsString()
  DISCORD_TOKEN: string

  @IsString()
  DISCORD_CLIENT_ID: string

  @IsString()
  DISCORD_CLIENT_SECRET: string

  @IsString()
  JWT_SECRET: string

  @IsString()
  FRONTEND_URL: string
}

export function validate(config: Record<string, unknown>) {
  const validatedConfig = plainToClass(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  })

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  })

  if (errors.length > 0) {
    throw new Error(`Config validation error: ${errors.toString()}`)
  }

  return validatedConfig
}
```

#### Step 7.2: Enable validation

**File**: `backend/src/app.module.ts`

```typescript
import { validate } from './config/env.validation';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate, // ← Add this
    }),
    // ... other imports
  ],
})
```

#### Step 7.3: Test

```bash
cd backend

# Test with missing env var:
# Temporarily rename .env to .env.backup
mv .env .env.backup

# Try to start (should fail with validation error):
npm run start:dev

# Restore:
mv .env.backup .env
```

---

## ✅ VALIDATION CHECKLIST

After completing the above tasks, verify:

- [ ] Frontend loads at http://localhost:3000 without errors
- [ ] Dashboard displays mock data correctly
- [ ] No TypeScript errors in frontend (`npm run build`)
- [ ] Backend starts without errors (`npm run start:dev`)
- [ ] API endpoints require authentication (401 without token)
- [ ] Discord OAuth login flow works
- [ ] Environment validation catches missing variables
- [ ] Git history doesn't contain secrets
- [ ] `.env` is in `.gitignore`

---

## 📋 NEXT STEPS (Week 1 continued)

### 8. Multi-Database Setup (4 hours)

See `IMPLEMENTATION_MAP.md` → Section 1.3

Key tasks:

- Create separate Prisma clients for main/latest/live
- Update DatabaseService to route operations correctly
- Implement data flow service (live → latest → main)

### 9. Frontend Auth Integration (3 hours)

See `IMPLEMENTATION_MAP.md` → Section 1.2

- Create AuthContext
- Build login page
- Add OAuth callback handler
- Implement protected routes

### 10. Security Hardening (2 hours)

See `IMPLEMENTATION_MAP.md` → Section 1.4

- Add rate limiting (Throttler)
- Configure Helmet & CORS
- Add input validation pipes
- Security audit

---

## 🚀 DEPLOYMENT READINESS

Before deploying to production, complete:

- [ ] All Phase 1 tasks (Foundation)
- [ ] Integration tests written and passing
- [ ] Security scan completed (npm audit)
- [ ] Docker images built and tested
- [ ] Environment variables configured in production
- [ ] Database migrations tested
- [ ] Monitoring setup (Prometheus + Grafana)

---

## 📚 REFERENCE

- **Full Strategy**: `STRATEGY.md` (big picture, architecture, phases)
- **Implementation Details**: `IMPLEMENTATION_MAP.md` (task-by-task guide)
- **This Document**: Quick-start priority list (do first)

---

## ⚡ FAST TRACK (If you want to skip auth for now)

If you want to temporarily skip authentication to get the frontend working faster:

1. **Keep API public temporarily**:

```typescript
// backend/src/modules/api/api.controller.ts
// Comment out @UseGuards(JwtAuthGuard) for now
// @UseGuards(JwtAuthGuard) // TODO: Re-enable auth
```

2. **Complete tasks 2-5** (frontend restoration)

3. **Come back to auth later** (tasks 6-7)

⚠️ **WARNING**: Don't deploy without authentication enabled!

---

## 💡 PRO TIPS

1. **Work in branches**: Create feature branches for each major task

   ```bash
   git checkout -b feature/frontend-restoration
   git checkout -b feature/auth-implementation
   ```

2. **Test incrementally**: Don't wait until everything is done to test

3. **Use the Task tool**: For complex multi-step tasks, let the Task agent help

4. **Commit frequently**: Small, focused commits are easier to debug

5. **Read the docs**:
   - NestJS: https://docs.nestjs.com
   - Next.js 15: https://nextjs.org/docs
   - Prisma: https://www.prisma.io/docs
   - TimescaleDB: https://docs.timescale.com

Good luck! 🚀
