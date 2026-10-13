# SOGGA Bot - Frontend Overhaul Strategy

## Executive Summary

The frontend requires a complete structural rebuild from the ground up. While components exist (Dashboard, UserStats, etc.), the Next.js 15 App Router foundation is missing. This document outlines a modern, scalable frontend architecture.

---

## 🎯 Frontend Vision

Transform the frontend into a **production-ready, real-time Discord analytics dashboard** with:

- Modern UI/UX with dark mode support
- Real-time data updates via WebSocket
- Advanced data visualization and analytics
- Responsive design (mobile-first)
- Accessibility (WCAG 2.1 AA)
- Export functionality (CSV, JSON, Excel)
- Admin panel for bot management

---

## 🏗️ New Architecture

### Technology Stack

```
┌──────────────────────────────────────────────────────┐
│                   PRESENTATION LAYER                 │
│  Next.js 15 App Router + React 18 + TypeScript      │
└──────────────────────────────────────────────────────┘
                          │
┌──────────────────────────────────────────────────────┐
│                    UI FRAMEWORK                      │
│  • Radix UI (accessible primitives)                 │
│  • shadcn/ui (pre-built components)                 │
│  • Tailwind CSS (styling)                           │
│  • Framer Motion (animations)                       │
└──────────────────────────────────────────────────────┘
                          │
┌──────────────────────────────────────────────────────┐
│                  STATE MANAGEMENT                    │
│  • React Context (auth, theme, global state)        │
│  • TanStack Query (server state, caching)           │
│  • Zustand (complex client state)                   │
│  • Socket.io-client (real-time events)              │
└──────────────────────────────────────────────────────┘
                          │
┌──────────────────────────────────────────────────────┐
│                 DATA VISUALIZATION                   │
│  • Recharts (primary charting library)              │
│  • Visx (advanced custom visualizations)            │
│  • React-Virtualized (large lists)                  │
│  • D3.js (complex data transformations)             │
└──────────────────────────────────────────────────────┘
                          │
┌──────────────────────────────────────────────────────┐
│                 FORMS & VALIDATION                   │
│  • React Hook Form (form management)                │
│  • Zod (schema validation)                          │
│  • date-fns (date manipulation)                     │
└──────────────────────────────────────────────────────┘
```

---

## 📁 New Directory Structure

```
frontend/src/
├── app/                          # Next.js 15 App Router
│   ├── layout.tsx               # Root layout with providers
│   ├── page.tsx                 # Landing page / redirect
│   ├── globals.css              # Global styles + Tailwind
│   ├── (auth)/                  # Auth route group
│   │   ├── login/
│   │   │   └── page.tsx        # Login page
│   │   └── callback/
│   │       └── page.tsx        # OAuth callback handler
│   ├── (dashboard)/            # Protected route group
│   │   ├── layout.tsx          # Dashboard layout with nav
│   │   ├── dashboard/
│   │   │   └── page.tsx        # Main dashboard
│   │   ├── users/
│   │   │   ├── page.tsx        # Users list
│   │   │   └── [userId]/
│   │   │       └── page.tsx    # User detail
│   │   ├── guilds/
│   │   │   ├── page.tsx        # Guilds list
│   │   │   └── [guildId]/
│   │   │       ├── page.tsx    # Guild overview
│   │   │       ├── channels/   # Channel analytics
│   │   │       └── members/    # Member list
│   │   ├── live/
│   │   │   └── page.tsx        # Live data monitor
│   │   ├── analytics/
│   │   │   └── page.tsx        # Advanced analytics
│   │   └── admin/
│   │       └── page.tsx        # Admin panel (role-protected)
│   └── api/                    # API routes (if needed)
│       └── export/route.ts     # Export endpoint
├── components/
│   ├── layout/
│   │   ├── Navigation.tsx      # Sidebar navigation
│   │   ├── Header.tsx          # Top header with user menu
│   │   └── Footer.tsx          # Footer
│   ├── dashboard/
│   │   ├── OverviewCards.tsx   # Stat cards
│   │   ├── ActivityChart.tsx   # Main activity chart
│   │   ├── RecentActivity.tsx  # Activity feed
│   │   └── TopGuilds.tsx       # Guild rankings
│   ├── users/
│   │   ├── UserList.tsx        # User table with search/filter
│   │   ├── UserCard.tsx        # User card component
│   │   ├── UserProfile.tsx     # User profile header
│   │   └── UserActivityChart.tsx
│   ├── guilds/
│   │   ├── GuildList.tsx       # Guild grid/list
│   │   ├── GuildCard.tsx       # Guild card
│   │   ├── GuildProfile.tsx    # Guild header
│   │   ├── ChannelList.tsx     # Channel listing
│   │   └── MemberTable.tsx     # Member table
│   ├── analytics/
│   │   ├── ActivityHeatmap.tsx # Hour/day heatmap
│   │   ├── EngagementScore.tsx # Engagement metric
│   │   ├── TrendChart.tsx      # Trend analysis
│   │   └── ComparisonChart.tsx # Comparison visualizations
│   ├── live/
│   │   ├── LiveFeed.tsx        # Real-time activity feed
│   │   ├── LiveStats.tsx       # Live stat counters
│   │   └── ConnectionStatus.tsx # WebSocket status
│   ├── common/
│   │   ├── ErrorBoundary.tsx   # Error boundary
│   │   ├── LoadingStates.tsx   # Skeleton loaders
│   │   ├── SearchBar.tsx       # Reusable search
│   │   ├── FilterPanel.tsx     # Reusable filters
│   │   ├── ExportButton.tsx    # Export dialog
│   │   ├── DateRangePicker.tsx # Date selection
│   │   └── ProtectedRoute.tsx  # Auth wrapper
│   └── ui/                     # shadcn/ui components
│       ├── button.tsx
│       ├── card.tsx
│       ├── dialog.tsx
│       ├── dropdown-menu.tsx
│       ├── input.tsx
│       ├── select.tsx
│       ├── table.tsx
│       ├── tabs.tsx
│       ├── toast.tsx
│       └── ...
├── lib/
│   ├── api.ts                  # API client with auth
│   ├── websocket.ts            # WebSocket client
│   ├── utils.ts                # Utility functions
│   ├── constants.ts            # App constants
│   └── validations.ts          # Zod schemas
├── hooks/
│   ├── useAuth.ts              # Auth hook
│   ├── useWebSocket.ts         # WebSocket hook
│   ├── useUser.ts              # User data hook
│   ├── useGuild.ts             # Guild data hook
│   ├── useLiveData.ts          # Live data hook
│   └── useExport.ts            # Export hook
├── contexts/
│   ├── AuthContext.tsx         # Auth state
│   ├── ThemeContext.tsx        # Theme state
│   └── WebSocketContext.tsx    # WebSocket state
├── types/
│   ├── index.ts                # All type definitions
│   ├── api.ts                  # API types
│   └── websocket.ts            # WebSocket types
└── styles/
    └── themes/                 # Theme configurations
        ├── default.ts
        └── dark.ts
```

---

## 🎨 Design System

### Color Palette

```typescript
// Light theme
const lightTheme = {
  background: 'hsl(0 0% 100%)',
  foreground: 'hsl(222.2 84% 4.9%)',
  primary: 'hsl(221.2 83.2% 53.3%)', // Discord blue
  secondary: 'hsl(210 40% 96.1%)',
  accent: 'hsl(210 40% 96.1%)',
  destructive: 'hsl(0 84.2% 60.2%)',
  success: 'hsl(142.1 76.2% 36.3%)',
  warning: 'hsl(38 92% 50%)',
  muted: 'hsl(210 40% 96.1%)',
  card: 'hsl(0 0% 100%)',
  border: 'hsl(214.3 31.8% 91.4%)',
}

// Dark theme
const darkTheme = {
  background: 'hsl(222.2 84% 4.9%)',
  foreground: 'hsl(210 40% 98%)',
  primary: 'hsl(217.2 91.2% 59.8%)',
  secondary: 'hsl(217.2 32.6% 17.5%)',
  accent: 'hsl(217.2 32.6% 17.5%)',
  destructive: 'hsl(0 62.8% 30.6%)',
  success: 'hsl(142.1 70.6% 45.3%)',
  warning: 'hsl(48 96% 53%)',
  muted: 'hsl(217.2 32.6% 17.5%)',
  card: 'hsl(222.2 84% 4.9%)',
  border: 'hsl(217.2 32.6% 17.5%)',
}
```

### Typography

```typescript
const typography = {
  fontFamily: {
    sans: ['var(--font-geist-sans)', 'system-ui', 'sans-serif'],
    mono: ['var(--font-geist-mono)', 'monospace'],
  },
  fontSize: {
    xs: '0.75rem', // 12px
    sm: '0.875rem', // 14px
    base: '1rem', // 16px
    lg: '1.125rem', // 18px
    xl: '1.25rem', // 20px
    '2xl': '1.5rem', // 24px
    '3xl': '1.875rem', // 30px
    '4xl': '2.25rem', // 36px
  },
  fontWeight: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
}
```

### Component Design Patterns

#### 1. Stat Cards

```
┌─────────────────────┐
│ Total Users         │ ← Label (muted)
│ 1,234              │ ← Value (large, bold)
│ +12% from last week│ ← Trend (small, success/destructive)
│ 📊 Icon            │ ← Optional icon
└─────────────────────┘
```

#### 2. Navigation

```
┌─────────────────────┐
│ 🤖 SOGGA           │ ← Logo/Brand
├─────────────────────┤
│ 📊 Dashboard       │ ← Active state highlight
│ 👥 Users           │
│ 🏰 Guilds          │
│ ⚡ Live            │
│ 📈 Analytics       │
├─────────────────────┤
│ ⚙️ Settings        │
│ 👤 Profile         │
│ 🚪 Logout          │
└─────────────────────┘
```

#### 3. Data Tables

```typescript
// Features:
- Sortable columns (click header)
- Search/filter panel
- Pagination (50/100/200 per page)
- Bulk actions (select multiple)
- Export button (CSV/JSON)
- Row click to view details
- Loading skeleton states
- Empty state with CTA
```

---

## 🚀 Implementation Phases

### Phase 1: Foundation (Days 1-3)

**Goal**: Get frontend running with basic structure

#### Day 1: Core Structure

- [x] Create app/layout.tsx with providers
- [x] Create app/page.tsx (landing/redirect)
- [x] Create app/globals.css with Tailwind config
- [x] Define all TypeScript types
- [x] Install dependencies (shadcn/ui, Radix, etc.)
- [x] Create ErrorBoundary component
- [x] Create loading skeleton components

#### Day 2: Authentication

- [ ] Create AuthContext with token management
- [ ] Build login page (app/(auth)/login/page.tsx)
- [ ] Build OAuth callback handler
- [ ] Create ProtectedRoute wrapper
- [ ] Update API client with auth headers
- [ ] Implement token refresh logic

#### Day 3: Layout & Navigation

- [ ] Create dashboard layout (app/(dashboard)/layout.tsx)
- [ ] Build Navigation component (sidebar)
- [ ] Build Header component (top bar with user menu)
- [ ] Add theme toggle (light/dark mode)
- [ ] Create mobile responsive menu

---

### Phase 2: Core Features (Days 4-7)

#### Day 4: Dashboard Page

- [ ] Rebuild dashboard page (app/(dashboard)/dashboard/page.tsx)
- [ ] Create OverviewCards component (4 stat cards)
- [ ] Build ActivityChart with Recharts
- [ ] Add RecentActivity feed component
- [ ] Add TopGuilds ranking widget
- [ ] Connect to real API (replace mock data)

#### Day 5: Users Pages

- [ ] Build users list page (app/(dashboard)/users/page.tsx)
  - Search bar
  - Filter panel (status, guilds)
  - Sortable table
  - Pagination
- [ ] Build user detail page (app/(dashboard)/users/[userId]/page.tsx)
  - User profile header
  - Tabs: Overview, Activity, Guilds, Stats
  - Activity chart (7/30/90 day toggle)
  - Export button

#### Day 6: Guilds Pages

- [ ] Build guilds list page (app/(dashboard)/guilds/page.tsx)
  - Grid/list view toggle
  - Search and filters
  - GuildCard components
- [ ] Build guild detail page (app/(dashboard)/guilds/[guildId]/page.tsx)
  - Guild profile header
  - Tabs: Overview, Channels, Members, Activity
  - Member table with search
  - Channel statistics

#### Day 7: Live Data Page

- [ ] Build live data page (app/(dashboard)/live/page.tsx)
- [ ] Create WebSocket context
- [ ] Build useWebSocket hook
- [ ] Create LiveFeed component (real-time activity)
- [ ] Add ConnectionStatus indicator
- [ ] Implement pause/resume controls

---

### Phase 3: Advanced Features (Days 8-10)

#### Day 8: Analytics Page

- [ ] Build analytics page (app/(dashboard)/analytics/page.tsx)
- [ ] Create ActivityHeatmap component (hour x day)
- [ ] Build EngagementScore widget
- [ ] Add TrendChart component
- [ ] Create ComparisonChart for guild/user comparisons
- [ ] Add date range picker

#### Day 9: Export & Admin

- [ ] Build ExportButton component with dialog
  - Format selection (CSV, JSON, Excel)
  - Date range picker
  - Data type selection
  - Progress indicator
- [ ] Build admin page (app/(dashboard)/admin/page.tsx)
  - Bot status dashboard
  - Database statistics
  - System metrics
  - Retention policy management
  - Error logs viewer

#### Day 10: Polish & Testing

- [ ] Add loading states everywhere
- [ ] Implement error handling (toast notifications)
- [ ] Add empty states with CTAs
- [ ] Test responsive design (mobile/tablet)
- [ ] Accessibility audit (keyboard nav, ARIA labels)
- [ ] Performance optimization (lazy loading, code splitting)
- [ ] Cross-browser testing

---

## 📊 Data Flow Architecture

### API Client Pattern

```typescript
// lib/api.ts
class ApiClient {
  private baseURL = process.env.NEXT_PUBLIC_API_URL
  private accessToken: string | null = null

  // Auth methods
  async login(code: string) { ... }
  async refreshToken() { ... }
  async logout() { ... }

  // User methods
  async getUsers(params?: PaginationParams) { ... }
  async getUser(userId: string) { ... }
  async getUserActivity(userId: string, dateRange: DateRange) { ... }

  // Guild methods
  async getGuilds(params?: PaginationParams) { ... }
  async getGuild(guildId: string) { ... }
  async getGuildStats(guildId: string) { ... }

  // Live data methods
  async getLiveData() { ... }

  // Export methods
  async createExport(params: ExportParams) { ... }
  async getExportStatus(jobId: string) { ... }
}
```

### React Query Configuration

```typescript
// lib/queryClient.ts
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      cacheTime: 10 * 60 * 1000, // 10 minutes
      retry: 3,
      refetchOnWindowFocus: false,
    },
  },
})

// Query keys structure
const queryKeys = {
  users: {
    all: ['users'],
    lists: () => [...queryKeys.users.all, 'list'],
    list: (filters: any) => [...queryKeys.users.lists(), filters],
    details: () => [...queryKeys.users.all, 'detail'],
    detail: (id: string) => [...queryKeys.users.details(), id],
    activity: (id: string, range: DateRange) => [
      ...queryKeys.users.detail(id),
      'activity',
      range,
    ],
  },
  guilds: {
    all: ['guilds'],
    lists: () => [...queryKeys.guilds.all, 'list'],
    list: (filters: any) => [...queryKeys.guilds.lists(), filters],
    details: () => [...queryKeys.guilds.all, 'detail'],
    detail: (id: string) => [...queryKeys.guilds.details(), id],
  },
  live: {
    all: ['live'],
    users: () => [...queryKeys.live.all, 'users'],
    guilds: () => [...queryKeys.live.all, 'guilds'],
  },
}
```

---

## 🔄 Real-Time Updates Strategy

### WebSocket Events

```typescript
// WebSocket event types
type WSEvent =
  | { type: 'user:update', userId: string, data: Partial<User> }
  | { type: 'guild:update', guildId: string, data: Partial<Guild> }
  | { type: 'message:create', message: Message }
  | { type: 'voice:update', voiceState: VoiceState }
  | { type: 'activity:new', activity: Activity }

// Usage in components
function UserDetailPage({ userId }: { userId: string }) {
  const { data: user } = useQuery(['users', userId], () => api.getUser(userId))

  useWebSocketSubscription(`user:${userId}:update`, (event) => {
    queryClient.setQueryData(['users', userId], (old) => ({
      ...old,
      ...event.data,
    }))
  })

  return <UserProfile user={user} />
}
```

---

## 🎯 Performance Targets

### Metrics

- **First Contentful Paint**: < 1.5s
- **Time to Interactive**: < 3s
- **Largest Contentful Paint**: < 2.5s
- **Cumulative Layout Shift**: < 0.1
- **First Input Delay**: < 100ms

### Optimization Strategies

1. **Code Splitting**: Dynamic imports for heavy components
2. **Image Optimization**: Next.js Image component with WebP
3. **React Query**: Intelligent caching and background refetching
4. **Virtual Scrolling**: React-Virtualized for large lists
5. **Debouncing**: Search inputs with 300ms debounce
6. **Lazy Loading**: Load charts/heavy components on demand
7. **Service Worker**: Cache static assets (optional in Phase 3)

---

## 📱 Responsive Design Breakpoints

```typescript
const breakpoints = {
  xs: '320px', // Mobile portrait
  sm: '640px', // Mobile landscape
  md: '768px', // Tablet portrait
  lg: '1024px', // Tablet landscape / Desktop
  xl: '1280px', // Desktop
  '2xl': '1536px', // Large desktop
}

// Layout adaptations:
// xs-sm: Stack all content vertically, hamburger menu
// md: 2-column layout, collapsible sidebar
// lg+: Full 3-column layout with persistent sidebar
```

---

## ♿ Accessibility Checklist

- [ ] Semantic HTML (nav, main, section, article)
- [ ] ARIA labels on all interactive elements
- [ ] Keyboard navigation (Tab, Enter, Escape, Arrow keys)
- [ ] Focus indicators visible on all focusable elements
- [ ] Color contrast ratio ≥ 4.5:1 for text
- [ ] Alt text for all images/icons
- [ ] Screen reader tested (NVDA/JAWS)
- [ ] Forms with proper labels and error messages
- [ ] Skip to main content link
- [ ] No keyboard traps

---

## 🧪 Testing Strategy

### Unit Tests (Jest + React Testing Library)

```typescript
// components/__tests__/UserCard.test.tsx
describe('UserCard', () => {
  it('renders user information correctly', () => {
    const user = mockUser()
    render(<UserCard user={user} />)
    expect(screen.getByText(user.username)).toBeInTheDocument()
  })

  it('shows online status badge', () => {
    const user = mockUser({ status: 'online' })
    render(<UserCard user={user} />)
    expect(screen.getByTestId('status-badge')).toHaveClass('bg-green-500')
  })
})
```

### Integration Tests (Playwright)

```typescript
// tests/users.spec.ts
test('user detail page displays activity chart', async ({ page }) => {
  await page.goto('/users/123')
  await expect(page.locator('[data-testid="activity-chart"]')).toBeVisible()
})

test('user search filters users correctly', async ({ page }) => {
  await page.goto('/users')
  await page.fill('input[placeholder="Search users"]', 'john')
  await page.waitForTimeout(500) // Debounce
  const users = page.locator('[data-testid="user-row"]')
  await expect(users).toHaveCount(3)
})
```

---

## 🚀 Deployment Optimization

### Build Configuration

```javascript
// next.config.js
module.exports = {
  output: 'standalone',
  compress: true,
  generateBuildId: async () => {
    return process.env.GIT_COMMIT_SHA || 'development'
  },
  experimental: {
    optimizeCss: true,
    optimizePackageImports: ['recharts', 'lucide-react'],
  },
  images: {
    domains: ['cdn.discordapp.com'],
    formats: ['image/webp', 'image/avif'],
  },
}
```

### Environment Variables (Production)

```bash
NEXT_PUBLIC_API_URL=https://api.sogga.io
NEXT_PUBLIC_WS_URL=wss://api.sogga.io/live
NEXT_PUBLIC_SENTRY_DSN=https://...
NODE_ENV=production
```

---

## 📚 Documentation

### Component Documentation (Storybook)

```bash
npm install --save-dev @storybook/react @storybook/nextjs
npx storybook init
```

### User Guide

- Getting started guide
- Feature walkthroughs
- FAQ section
- Troubleshooting guide

---

## 🎉 Success Criteria

### Phase 1 Complete When:

- [x] Frontend builds without errors
- [x] Authentication works (login/logout)
- [x] Basic navigation functional
- [x] Dashboard shows real data

### Phase 2 Complete When:

- [ ] All core pages implemented
- [ ] Real-time updates working
- [ ] Export functionality works
- [ ] Mobile responsive

### Phase 3 Complete When:

- [ ] Advanced analytics implemented
- [ ] Admin panel functional
- [ ] Performance targets met
- [ ] Accessibility audit passed
- [ ] Tests written and passing (>70% coverage)

---

## 🔗 Related Documents

- **STRATEGY.md**: Overall project strategy
- **IMPLEMENTATION_MAP.md**: Detailed backend implementation
- **QUICK_START.md**: Immediate action items

---

**Let's build an amazing Discord analytics platform!** 🚀
