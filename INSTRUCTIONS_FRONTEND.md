# Sonalika Demand Intelligence — Frontend Build Instructions
> **Read this entire document before writing a single line of code.**
> The ML service must be deployed and its Railway URL must be available before
> you start this build. Every data point in this app comes from that service.

---

## 0. What You Are Building

A Next.js 14 web application — **Sonalika Demand Intelligence Platform** — that is the
face of the ML service. It calls the FastAPI backend for all forecasts, inventory data,
and scenario outputs. It calls Google Gemini for natural language insight summaries.

**This is a sales demo** for a prospect (Head of IT / Digital Transformation at Sonalika
Tractors). Every screen must make one thing viscerally clear:
> *"This is the problem we have every season — and this is the tool our planning team needs."*

---

## 1. Environment Variables

```bash
# .env.local — never commit this file

# ML Service (Railway) — get this after deploying the ML service
ML_SERVICE_URL=https://your-service.up.railway.app

# Supabase — only needed for market signals screen (raw data display)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# Gemini — server-side only, never NEXT_PUBLIC
GEMINI_API_KEY=your_gemini_api_key

# App identity
NEXT_PUBLIC_APP_NAME="Sonalika Demand Intelligence"
NEXT_PUBLIC_APP_SUBTITLE="Powered by Dexian AI"
```

---

## 2. Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router) |
| Styling | Tailwind CSS |
| UI Components | shadcn/ui |
| Charts | Recharts |
| Icons | lucide-react |
| HTTP client | Native fetch (no axios needed) |
| State | React useState / useContext |

---

## 3. Setup Commands

```bash
npx create-next-app@latest sonalika-demand-intelligence \
  --typescript --tailwind --eslint --app --src-dir \
  --import-alias "@/*"

cd sonalika-demand-intelligence

npm install recharts lucide-react
npx shadcn@latest init
npx shadcn@latest add card badge button separator tabs skeleton
```

---

## 4. Project Structure

```
src/
├── app/
│   ├── layout.tsx                     # Root layout — sidebar + topbar
│   ├── page.tsx                       # Redirect → /command-center
│   ├── command-center/
│   │   └── page.tsx
│   ├── demand-intelligence/
│   │   └── page.tsx
│   ├── production-planning/
│   │   └── page.tsx
│   ├── inventory-health/
│   │   └── page.tsx
│   ├── market-signals/
│   │   └── page.tsx
│   ├── scenario-planner/
│   │   └── page.tsx
│   └── api/
│       └── insight/
│           └── route.ts               # Gemini proxy — server side only
├── components/
│   ├── layout/
│   │   ├── Sidebar.tsx
│   │   └── TopBar.tsx
│   └── shared/
│       ├── KpiCard.tsx
│       ├── AlertCard.tsx
│       ├── AiInsightPanel.tsx
│       ├── StatusBadge.tsx
│       └── PageHeader.tsx
└── lib/
    ├── ml-client.ts                   # All calls to ML service
    ├── types.ts                       # TypeScript interfaces
    └── utils.ts                       # Formatters (₹, units, %)
```

---

## 5. TypeScript Types (`src/lib/types.ts`)

```typescript
// ── ML Service response types ─────────────────────────────────────────────

export interface ForecastPoint {
  ds: string
  units_ai: number
  units_lower: number
  units_upper: number
  units_naive: number
}

export interface HistoricalPoint {
  ds: string
  units_sold: number
}

export interface ForecastResponse {
  region: string
  model: string
  forecast: ForecastPoint[]
  historical: HistoricalPoint[]
  signal_contributions: {
    monsoon_index: number
    msp_wheat: number
    diesel_price: number
    industry_sales: number
  }
  model_accuracy: {
    mae: number
    mape: number
  }
}

export interface InventoryHealth {
  region: string
  model: string
  available: number
  optimal: number
  ratio: number
  status: 'overstock' | 'understock' | 'healthy'
  deviation_pct: number
  days_of_cover: number | null
  risk_cr: number
  price_l: number
}

export interface Recommendation {
  action: string
  from_region: string
  to_region: string
  model: string
  units: number
  saving_cr: number
  priority: 'high' | 'medium'
  rationale: string
}

export interface InventorySummary {
  health_score: number
  total_risk_cr: number
  total_saving_cr: number
  overstock_count: number
  understock_count: number
  healthy_count: number
  action_count: number
}

export interface InventoryResponse {
  summary: InventorySummary
  health: InventoryHealth[]
  recommendations: Recommendation[]
}

export interface ScenarioRequest {
  region: string
  model: string
  horizon_months?: number
  monsoon_index?: number
  msp_change_pct?: number
  diesel_change_pct?: number
  market_growth_pct?: number
}

export interface ScenarioAggregateResponse {
  baseline_total: number
  scenario_total: number
  delta_units: number
  delta_pct: number
  financial_cr: number
  top_region: string
  top_region_delta: number
  top_model: string
  top_model_delta: number
  region_impacts: Record<string, number>
  model_impacts: Record<string, number>
  overrides_applied: Record<string, number>
}

export interface MarketSignal {
  year: number
  month: number
  monsoon_index: number
  msp_wheat: number
  msp_paddy: number
  diesel_price: number
  industry_sales: number
  ds?: string
}
```

---

## 6. ML Client (`src/lib/ml-client.ts`)

All calls to the ML service go through this single file.
Never call the ML service URL directly from page components.

```typescript
const ML_BASE = process.env.ML_SERVICE_URL
  || process.env.NEXT_PUBLIC_ML_SERVICE_URL
  || 'http://localhost:8000'

async function mlFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${ML_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    // Cache for 5 minutes on static screens, no cache on scenario
    next: options?.method === 'POST' ? { revalidate: 0 } : { revalidate: 300 },
  })
  if (!res.ok) {
    const error = await res.text()
    throw new Error(`ML service error ${res.status}: ${error}`)
  }
  return res.json()
}

export const mlClient = {
  // Health
  health: () =>
    mlFetch<{ status: string; models_loaded: number }>('/health'),

  // Forecast
  forecast: (region: string, model: string, horizon = 6) =>
    mlFetch<ForecastResponse>(
      `/forecast?region=${encodeURIComponent(region)}&model=${encodeURIComponent(model)}&horizon_months=${horizon}`
    ),

  forecastAllRegions: (model: string, horizon = 6) =>
    mlFetch<{ results: ForecastResponse[] }>(
      `/forecast/all-regions?model=${encodeURIComponent(model)}&horizon_months=${horizon}`
    ),

  forecastAllModels: (region: string, horizon = 6) =>
    mlFetch<{ results: ForecastResponse[] }>(
      `/forecast/all-models?region=${encodeURIComponent(region)}&horizon_months=${horizon}`
    ),

  // Inventory
  inventory: (horizon = 6) =>
    mlFetch<InventoryResponse>(`/inventory?horizon_months=${horizon}`),

  // Scenario
  scenario: (req: ScenarioRequest) =>
    mlFetch<ScenarioAggregateResponse>('/scenario/aggregate', {
      method: 'POST',
      body: JSON.stringify(req),
    }),

  // Market signals
  marketSignals: () =>
    mlFetch<{ signals: MarketSignal[] }>('/market-signals'),

  // Historical
  historical: (region: string, model: string) =>
    mlFetch<{ historical: HistoricalPoint[] }>(
      `/historical?region=${encodeURIComponent(region)}&model=${encodeURIComponent(model)}`
    ),
}
```

---

## 7. Utilities (`src/lib/utils.ts`)

```typescript
// Format units — show in thousands for large numbers
export function fmtUnits(n: number): string {
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`
  return n.toLocaleString('en-IN')
}

// Format ₹ Crores
export function fmtCr(n: number): string {
  return `₹${n.toFixed(2)} Cr`
}

// Format % with sign
export function fmtPct(n: number, decimals = 1): string {
  const sign = n > 0 ? '+' : ''
  return `${sign}${n.toFixed(decimals)}%`
}

// Format month label for charts e.g. "Sep 25"
export function fmtMonth(ds: string): string {
  const d = new Date(ds)
  return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
}

// Health status color
export function statusColor(status: string): string {
  const map: Record<string, string> = {
    overstock:  'text-red-600',
    understock: 'text-amber-600',
    healthy:    'text-green-600',
    overbuild:  'text-red-600',
    underbuild: 'text-amber-600',
    on_track:   'text-green-600',
  }
  return map[status] ?? 'text-gray-600'
}

// Health status label
export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    overstock:  'Overstock',
    understock: 'Understock',
    healthy:    'Healthy',
    overbuild:  'Overbuild',
    underbuild: 'Underbuild',
    on_track:   'On Track',
  }
  return map[status] ?? status
}

// Month name
export function monthName(m: number): string {
  return ['', 'Jan','Feb','Mar','Apr','May','Jun',
               'Jul','Aug','Sep','Oct','Nov','Dec'][m]
}
```

---

## 8. Design System

### Color Palette — use these classes throughout, no exceptions

```
Navy sidebar bg:     bg-[#1E3A5F]
Teal (AI / good):    text-teal-600  bg-teal-50  border-teal-200
Red (risk / alert):  text-red-600   bg-red-50   border-red-200
Amber (warning):     text-amber-600 bg-amber-50 border-amber-200
Green (healthy):     text-green-600 bg-green-50 border-green-200
Blue (info):         text-blue-600  bg-blue-50  border-blue-200
Page bg:             bg-gray-50
Card bg:             bg-white
```

### Four Non-Negotiable Visual Rules
1. **Every ₹ risk figure** → `font-bold text-red-600`
2. **Every AI-generated insight** → yellow card (`bg-yellow-50 border-yellow-200`) + "✨ AI" badge
3. **Every before/after comparison** → always a chart, never two numbers in prose
4. **Every status** → always a coloured badge, never plain text

### Card Style (use everywhere)
```tsx
<div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
```

### AI Insight Panel Style
```tsx
<div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
  <span className="text-xs bg-yellow-300 text-yellow-900 px-2 py-0.5 rounded-full font-semibold">
    ✨ AI Insight
  </span>
  <p className="mt-2 text-sm text-gray-700">{insight}</p>
</div>
```

---

## 9. Shared Components

### `StatusBadge.tsx`
```tsx
import { cn } from '@/lib/utils'

const config: Record<string, { bg: string; text: string; label: string }> = {
  overstock:  { bg: 'bg-red-100',   text: 'text-red-700',   label: 'Overstock'  },
  understock: { bg: 'bg-amber-100', text: 'text-amber-700', label: 'Understock' },
  healthy:    { bg: 'bg-green-100', text: 'text-green-700', label: 'Healthy'    },
  overbuild:  { bg: 'bg-red-100',   text: 'text-red-700',   label: 'Overbuild'  },
  underbuild: { bg: 'bg-amber-100', text: 'text-amber-700', label: 'Underbuild' },
  on_track:   { bg: 'bg-green-100', text: 'text-green-700', label: 'On Track'   },
  high:       { bg: 'bg-red-100',   text: 'text-red-700',   label: 'High'       },
  medium:     { bg: 'bg-amber-100', text: 'text-amber-700', label: 'Medium'     },
}

export function StatusBadge({ status }: { status: string }) {
  const c = config[status] ?? { bg: 'bg-gray-100', text: 'text-gray-700', label: status }
  return (
    <span className={cn('px-2 py-0.5 rounded-full text-xs font-semibold', c.bg, c.text)}>
      {c.label}
    </span>
  )
}
```

### `KpiCard.tsx`
```tsx
interface KpiCardProps {
  label:    string
  value:    string
  subtext?: string
  delta?:   string          // e.g. "+12% vs last year"
  color?:   'red' | 'green' | 'amber' | 'blue' | 'default'
  icon?:    React.ReactNode
}

const colorMap = {
  red:     'text-red-600',
  green:   'text-green-600',
  amber:   'text-amber-600',
  blue:    'text-blue-600',
  default: 'text-gray-900',
}

export function KpiCard({ label, value, subtext, delta, color = 'default', icon }: KpiCardProps) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-5">
      <div className="flex items-start justify-between">
        <p className="text-sm text-gray-500 font-medium">{label}</p>
        {icon && <div className="text-gray-400">{icon}</div>}
      </div>
      <p className={cn('text-3xl font-bold mt-1', colorMap[color])}>{value}</p>
      {delta && <p className="text-xs text-gray-500 mt-1">{delta}</p>}
      {subtext && <p className="text-xs text-gray-400 mt-1">{subtext}</p>}
    </div>
  )
}
```

### `AiInsightPanel.tsx`
```tsx
import { Skeleton } from '@/components/ui/skeleton'

interface Props {
  insight:   string | null
  isLoading: boolean
  screen:    string
}

export function AiInsightPanel({ insight, isLoading, screen }: Props) {
  return (
    <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mt-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xs bg-yellow-300 text-yellow-900 px-2 py-0.5 rounded-full font-semibold">
          ✨ AI Insight
        </span>
        <span className="text-xs text-yellow-700">{screen}</span>
      </div>
      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-4 w-full bg-yellow-200" />
          <Skeleton className="h-4 w-3/4 bg-yellow-200" />
        </div>
      ) : (
        <p className="text-sm text-gray-700 leading-relaxed">{insight}</p>
      )}
    </div>
  )
}
```

### `AlertCard.tsx`
```tsx
interface AlertCardProps {
  severity:    'red' | 'amber' | 'green'
  region:      string
  model:       string
  description: string
  impact:      string
  ctaLabel:    string
  ctaHref:     string
}

const severityConfig = {
  red:   { icon: '🔴', border: 'border-l-red-500',   bg: 'bg-red-50'   },
  amber: { icon: '🟡', border: 'border-l-amber-500', bg: 'bg-amber-50' },
  green: { icon: '🟢', border: 'border-l-green-500', bg: 'bg-green-50' },
}

export function AlertCard({ severity, region, model, description, impact, ctaLabel, ctaHref }: AlertCardProps) {
  const cfg = severityConfig[severity]
  return (
    <div className={cn('border-l-4 rounded-r-xl p-4 flex items-start justify-between', cfg.border, cfg.bg)}>
      <div className="flex gap-3">
        <span className="text-lg mt-0.5">{cfg.icon}</span>
        <div>
          <p className="font-semibold text-sm text-gray-800">
            {region} &nbsp;|&nbsp; {model}
          </p>
          <p className="text-sm text-gray-600 mt-0.5">{description}</p>
          <p className="text-sm font-bold text-red-600 mt-1">{impact}</p>
        </div>
      </div>
      <a
        href={ctaHref}
        className="ml-4 shrink-0 text-xs bg-white border border-gray-200 
                   hover:bg-gray-50 px-3 py-1.5 rounded-lg font-medium text-gray-700"
      >
        {ctaLabel} →
      </a>
    </div>
  )
}
```

---

## 10. Layout

### `src/app/layout.tsx`
```tsx
import { Sidebar } from '@/components/layout/Sidebar'
import { TopBar } from '@/components/layout/TopBar'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-50">
        <div className="flex h-screen overflow-hidden">
          <Sidebar />
          <div className="flex flex-col flex-1 overflow-hidden">
            <TopBar />
            <main className="flex-1 overflow-y-auto p-6">
              {children}
            </main>
          </div>
        </div>
      </body>
    </html>
  )
}
```

### `Sidebar.tsx`
```tsx
'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard, TrendingUp, Factory,
  Warehouse, BarChart2, Sliders
} from 'lucide-react'

const NAV = [
  { href: '/command-center',       label: 'Command Center',       icon: LayoutDashboard },
  { href: '/demand-intelligence',  label: 'Demand Intelligence',  icon: TrendingUp      },
  { href: '/production-planning',  label: 'Production Planning',  icon: Factory         },
  { href: '/inventory-health',     label: 'Inventory Health',     icon: Warehouse       },
  { href: '/market-signals',       label: 'Market Signals',       icon: BarChart2       },
  { href: '/scenario-planner',     label: 'Scenario Planner',     icon: Sliders         },
]

export function Sidebar() {
  const path = usePathname()
  return (
    <aside className="w-60 shrink-0 bg-[#1E3A5F] flex flex-col h-full">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/10">
        <p className="text-white font-bold text-sm leading-tight">
          Sonalika Demand<br />Intelligence
        </p>
        <p className="text-white/50 text-xs mt-1">Powered by Dexian AI</p>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = path.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors',
                active
                  ? 'bg-teal-600/20 text-teal-300 border-l-2 border-teal-400'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              )}
            >
              <Icon size={16} />
              {label}
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="px-5 py-4 border-t border-white/10">
        <p className="text-white/30 text-xs">Data as of Mar 2026</p>
      </div>
    </aside>
  )
}
```

### `TopBar.tsx`
```tsx
'use client'
import { usePathname } from 'next/navigation'

const TITLES: Record<string, { title: string; description: string }> = {
  '/command-center':      { title: 'Command Center',      description: 'Morning briefing — open alerts and demand summary'         },
  '/demand-intelligence': { title: 'Demand Intelligence', description: 'AI forecast vs naive baseline — historical + forward view'  },
  '/production-planning': { title: 'Production Planning', description: 'AI-recommended build plan vs current schedule'              },
  '/inventory-health':    { title: 'Inventory Health',    description: 'Regional stock levels and rebalancing recommendations'      },
  '/market-signals':      { title: 'Market Signals',      description: 'External signals driving the demand model'                 },
  '/scenario-planner':    { title: 'Scenario Planner',    description: 'What-if analysis — adjust signals and see the impact live' },
}

export function TopBar() {
  const path   = usePathname()
  const prefix = '/' + path.split('/')[1]
  const info   = TITLES[prefix] ?? { title: 'Dashboard', description: '' }

  return (
    <header className="h-16 bg-white border-b border-gray-200 px-6 flex items-center justify-between shrink-0">
      <div>
        <h1 className="text-base font-semibold text-gray-900">{info.title}</h1>
        <p className="text-xs text-gray-400">{info.description}</p>
      </div>
      <div className="text-xs text-gray-400 bg-gray-100 px-3 py-1.5 rounded-full">
        Data as of Mar 2026
      </div>
    </header>
  )
}
```

---

## 11. Gemini API Route (`src/app/api/insight/route.ts`)

```typescript
import { NextRequest, NextResponse } from 'next/server'

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent'

const SYSTEM_PROMPT = `You are a supply chain advisor for an Indian tractor manufacturer.
You are given structured data from a demand forecasting model.
Write a concise 2-3 sentence insight a planning manager can act on immediately.
Rules:
- Be specific with numbers from the data provided
- Do not explain how the model works
- Do not hedge or use "might" / "could" — be direct
- Focus on the single most actionable finding
- End with a concrete recommendation
Respond in plain English only. No markdown, no bullet points.`

const SCREEN_CONTEXT: Record<string, string> = {
  'command-center':      'Overall situation summary and top priority action',
  'demand-intelligence': 'Why the AI forecast differs from naive and what it means for planning',
  'production-planning': 'Top 2 production plan adjustments needed and the ₹ impact',
  'inventory-health':    'Most urgent rebalancing action and working capital at stake',
  'scenario-planner':    'What this scenario means for the business and how to respond',
}

export async function POST(req: NextRequest) {
  try {
    const { screen, context } = await req.json()

    const screenHint = SCREEN_CONTEXT[screen] ?? 'General planning insight'
    const prompt = `Screen: ${screen} (${screenHint})\n\nData:\n${JSON.stringify(context, null, 2)}`

    const res = await fetch(`${GEMINI_URL}?key=${process.env.GEMINI_API_KEY}`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          { role: 'user', parts: [{ text: SYSTEM_PROMPT }] },
          { role: 'model', parts: [{ text: 'Understood. I will give direct, data-specific insights.' }] },
          { role: 'user', parts: [{ text: prompt }] },
        ],
        generationConfig: {
          maxOutputTokens: 180,
          temperature:     0.25,
        },
      }),
    })

    const data = await res.json()
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? 'Insight unavailable.'

    return NextResponse.json({ insight: text })
  } catch (err) {
    console.error('Gemini error:', err)
    return NextResponse.json({ insight: 'AI insight temporarily unavailable.' }, { status: 200 })
  }
}
```

---

## 12. Module Specifications

---

### Module 1 — Command Center (`/command-center`)

**Purpose:** First screen the prospect sees. Makes cost of inaction visible in 10 seconds.

**Data to fetch on load:**
```typescript
const [inventory, setInventory] = useState<InventoryResponse | null>(null)
// fetch from mlClient.inventory() on mount
```

**KPI Strip — 4 cards:**

| Card | Value | Color rule |
|---|---|---|
| Units Forecast (90 days) | Sum all `units_ai` from inventory forecasts for next 3 months | Default |
| Inventory Health Score | `inventory.summary.health_score` | green>80, amber 60–80, red<60 |
| Alerts Requiring Action | `inventory.summary.action_count` | red if >0 |
| ₹ At Risk | `inventory.summary.total_risk_cr` formatted as ₹X Cr | red, bold |

**Alert Feed:**

Generate alerts dynamically from `inventory.health`. Sort by `Math.abs(deviation_pct)` descending. Show top 4.

Alert card logic:
```typescript
function buildAlerts(health: InventoryHealth[]): AlertCardProps[] {
  return health
    .filter(h => h.status !== 'healthy' || /* include 1 green */ false)
    .sort((a, b) => Math.abs(b.deviation_pct) - Math.abs(a.deviation_pct))
    .slice(0, 4)
    .map(h => ({
      severity:    h.status === 'overstock' ? 'red' : h.status === 'understock' ? 'amber' : 'green',
      region:      h.region,
      model:       h.model,
      description: h.status === 'overstock'
        ? `Inventory ${h.deviation_pct.toFixed(0)}% above optimal. Monsoon index at 84% suggests demand revision.`
        : h.status === 'understock'
        ? `Stock ${Math.abs(h.deviation_pct).toFixed(0)}% below optimal. ${h.days_of_cover ?? '?'} days of cover remaining.`
        : `Inventory within optimal range.`,
      impact:      h.risk_cr > 0 ? `₹${h.risk_cr.toFixed(2)} Cr at risk` : 'No immediate risk',
      ctaLabel:    'View Inventory',
      ctaHref:     '/inventory-health',
    }))
}
```

**AI Insight Panel:**

Call after inventory loads:
```typescript
const insightContext = {
  health_score:   inventory.summary.health_score,
  total_risk_cr:  inventory.summary.total_risk_cr,
  action_count:   inventory.summary.action_count,
  top_alerts:     alerts.slice(0, 3).map(a => ({
    region: a.region, model: a.model, status: a.severity, impact: a.impact
  })),
  recommendations_count: inventory.recommendations.length,
  top_saving_cr:  inventory.summary.total_saving_cr,
}
// POST /api/insight with { screen: 'command-center', context: insightContext }
```

---

### Module 2 — Demand Intelligence (`/demand-intelligence`)

**Purpose:** Show historical demand + AI forecast + prove AI outperforms naive.

**Controls:**
```tsx
// Region dropdown
const REGIONS = ['Punjab-Haryana', 'UP-Bihar', 'MP-Rajasthan', 'Maharashtra-Gujarat', 'South']
const [region, setRegion] = useState('Punjab-Haryana')

// Model dropdown
const MODELS = ['Tiger DI 35', 'Tiger DI 50', 'Tiger DI 75', 'Worldtrac 60']
const [model, setModel] = useState('Tiger DI 50')

// Fetch on change: mlClient.forecast(region, model, 6)
```

**Section 2a + 2b — Combined Chart (Recharts LineChart):**

Merge historical + forecast into one dataset for charting:
```typescript
// Chart data structure
type ChartPoint = {
  ds: string
  label: string          // "Sep 25"
  actual?: number        // historical only
  units_ai?: number      // forecast only
  units_naive?: number   // forecast only
  units_lower?: number   // forecast confidence band
  units_upper?: number   // forecast confidence band
  isForecast: boolean
}
```

Chart spec:
- X-axis: month labels, vertical reference line at "Mar 26" (forecast start)
- Historical line: solid `#2563EB` (blue) — labelled "Actual Sales"
- AI forecast line: solid `#0D9488` (teal) — labelled "AI Forecast"
- Naive forecast line: dashed `#9CA3AF` (grey) — labelled "Current Approach"
- Confidence band: `<Area>` between lower/upper, fill `#0D948820` (teal, transparent)
- Add a vertical `<ReferenceLine>` at the boundary with label "Forecast →"
- The gap between teal and grey lines IS the value proposition — make it obvious

**Section 2c — Before vs After Proof Panel:**

Query Q3 2025 data (Jul–Sep 2025) from the `historical` array in the forecast response.
Then get naive for the same period from any Q3 2025 rows if present, or compute from
prior-year actuals in historical.

Display as a `BarChart` with 3 bars:
```typescript
const proofData = [
  { name: 'Current\nApproach', units: naiveTotal,  fill: '#9CA3AF' },
  { name: 'AI\nForecast',      units: aiTotal,     fill: '#0D9488' },
  { name: 'Actual\nSales',     units: actualTotal, fill: '#1E3A5F' },
]
```

Below the chart, render:
```tsx
<div className="grid grid-cols-3 gap-4 mt-4">
  <MetricBox label="Naive Error"  value={`${naiveError.toFixed(1)}%`}  color="red"   note="Over-forecast" />
  <MetricBox label="AI Error"     value={`${aiError.toFixed(1)}%`}     color="green" note="Over-forecast" />
  <MetricBox label="Units Saved"  value={fmtUnits(naiveTotal - aiTotal)} color="teal"  note="From avoiding overstock" />
</div>
```

Callout below:
> *"In Q3 2025, naive last-year forecasting over-predicted demand by [X]%, while the AI model — incorporating the weak monsoon signal — predicted within [Y]% of actual sales."*

**Section 2d — Signal Contribution Panel:**

Use `forecast.signal_contributions` from the API response.
Display as a horizontal bar chart:
```typescript
const signals = [
  { name: 'Monsoon Index', value: forecast.signal_contributions.monsoon_index, unit: '84% of normal' },
  { name: 'MSP Wheat',     value: forecast.signal_contributions.msp_wheat,     unit: '+₹150/quintal' },
  { name: 'Diesel Price',  value: forecast.signal_contributions.diesel_price,  unit: '+₹3/litre'     },
  { name: 'Industry Volume', value: forecast.signal_contributions.industry_sales, unit: 'TMA data'   },
]
```

Color bars: positive = teal, negative = red.
Label each bar with the signal value and its impact direction.

Below the chart:
> *"These are the 4 signals your planning process doesn't track systematically. The model watches them automatically."*

**Model Accuracy Badge:**
```tsx
<div className="flex gap-4 text-xs text-gray-500 mt-2">
  <span>Model accuracy: <strong className="text-teal-600">{(100 - forecast.model_accuracy.mape * 100).toFixed(1)}%</strong></span>
  <span>MAE: <strong>{forecast.model_accuracy.mae.toFixed(0)} units/month</strong></span>
</div>
```

**AI Insight:** Pass signal contributions + forecast summary + proof point numbers.

---

### Module 3 — Production Planning (`/production-planning`)

**Purpose:** Show the gap between Sonalika's current build plan and what the AI recommends.

**Data:** Derive production recommendations from forecast data.

```typescript
// Fetch forecasts for all regions, all models, 6-month horizon
// Aggregate to get total monthly demand forecast
// Compute "current plan" as naive forecast total per month per model
// Compute "AI recommended" as AI forecast total per month per model
// Compute delta and status

const MONTHS = ['Apr 2026','May 2026','Jun 2026','Jul 2026','Aug 2026','Sep 2026']

type PlanRow = {
  month: string
  model: string
  current_plan:    number   // sum of units_naive across all regions
  ai_recommended:  number   // sum of units_ai across all regions
  delta:           number   // ai_recommended - current_plan
  status:          'overbuild' | 'underbuild' | 'on_track'
  risk_cr:         number
}

function computeStatus(delta: number, current: number): PlanRow['status'] {
  const pct = Math.abs(delta) / current
  if (delta < 0 && pct > 0.10) return 'overbuild'    // current plan > AI by >10%
  if (delta > 0 && pct > 0.10) return 'underbuild'   // current plan < AI by >10%
  return 'on_track'
}
```

**Main Table:**

Columns: Month | Model | Current Plan | AI Recommended | Delta | Status | ₹ Impact

- Delta cell: `+X` in green (underbuild) or `−X` in red (overbuild)
- Status cell: `<StatusBadge />`
- ₹ Impact: `font-bold text-red-600` if overbuild, `text-amber-600` if underbuild
- Clicking a row expands it inline to show which region drove the biggest variance

**Capacity Utilisation Chart (BarChart):**

Show % utilisation per month:
```typescript
// current_plan / (total_capacity_per_month) * 100
// Use 30,000 units/month as total factory capacity (Hoshiarpur plant)
// Show current plan bars (grey) vs AI recommended bars (teal)
// Add reference lines at 75% (min efficient) and 95% (risk zone)
```

**Historical Callout Card (fixed):**
```tsx
<div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mt-4">
  <p className="text-sm font-semibold text-amber-800">📋 Historical Reference</p>
  <p className="text-sm text-amber-700 mt-1">
    In Rabi 2024, Tiger DI 50 was overproduced by ~2,100 units. At ₹7.2L per unit,
    that's <strong className="text-red-600">₹15.1 Cr</strong> in excess inventory
    carried for 4+ months.
  </p>
</div>
```

**AI Insight:** Pass top 3 overbuild/underbuild rows with ₹ impact.

---

### Module 4 — Inventory Health (`/inventory-health`)

**Purpose:** Regional stock vs optimal. Where to act and what it costs not to.

**Data:** `mlClient.inventory()` — returns health, recommendations, summary.

**Summary KPI Strip (4 cards):**
- Health Score — `inventory.summary.health_score` (color by score)
- Total ₹ At Risk — `total_risk_cr` (red, bold)
- Overstock Regions — `overstock_count`
- Actions Available — `action_count` (teal)

**Region Health Grid (5 cards, 2–3 column grid):**

Each region card:
```tsx
<div className="bg-white border border-gray-200 rounded-xl p-5">
  {/* Region header with overall status badge */}
  <div className="flex justify-between items-center mb-3">
    <h3 className="font-semibold text-gray-800">{region}</h3>
    <StatusBadge status={regionStatus} />
  </div>

  {/* Per-model rows */}
  {regionModels.map(item => (
    <div key={item.model} className="mb-3">
      <div className="flex justify-between text-xs text-gray-500 mb-1">
        <span>{item.model}</span>
        <span className={item.status === 'overstock' ? 'text-red-600 font-semibold' : ''}>
          {item.available.toLocaleString()} / {item.optimal.toLocaleString()} units
        </span>
      </div>
      {/* Health bar */}
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={cn('h-full rounded-full', item.status === 'overstock' ? 'bg-red-400' : item.status === 'understock' ? 'bg-amber-400' : 'bg-green-400')}
          style={{ width: `${Math.min(item.ratio * 100, 100)}%` }}
        />
      </div>
      {item.risk_cr > 0 && (
        <p className="text-xs text-red-600 font-bold mt-0.5">₹{item.risk_cr.toFixed(2)} Cr at risk</p>
      )}
    </div>
  ))}
</div>
```

**Rebalancing Recommendations Panel:**

Show `inventory.recommendations` as cards, sorted by saving_cr descending:
```tsx
{recommendations.map((rec, i) => (
  <div key={i} className="bg-teal-50 border border-teal-200 rounded-xl p-4">
    <div className="flex items-start justify-between">
      <div>
        <p className="font-semibold text-sm text-teal-800">
          Move {rec.units.toLocaleString()} units {rec.model}
        </p>
        <p className="text-sm text-gray-600 mt-0.5">
          {rec.from_region} → {rec.to_region}
        </p>
        <p className="text-xs text-gray-500 mt-1">{rec.rationale}</p>
      </div>
      <div className="text-right shrink-0 ml-4">
        <p className="text-lg font-bold text-teal-700">₹{rec.saving_cr.toFixed(2)} Cr</p>
        <p className="text-xs text-gray-500">potential saving</p>
        <StatusBadge status={rec.priority} />
      </div>
    </div>
  </div>
))}
```

**Important note (always visible at bottom):**
```tsx
<p className="text-xs text-gray-400 mt-4 italic">
  📌 Inventory shown at regional warehouse / factory dispatch level.
  Dealer-level granularity available upon DMS integration.
</p>
```

**AI Insight:** Pass summary + top 2 recommendations with regions/units/saving.

---

### Module 5 — Market Signals (`/market-signals`)

**Purpose:** Show the 4 external signals the model monitors. Demonstrate what current planning ignores.

**Data:** `mlClient.marketSignals()`

**4 Signal Cards (2×2 grid):**

**Card 1 — Monsoon Index**
```tsx
// Latest value: most recent monsoon_index from signals
// Trend: LineChart of all 24 months, with ReferenceLine at y=100 (normal)
// Impact badge: compute from latest value
//   < 85: "⚠️ Significant negative demand impact"
//   85-95: "⚠️ Moderate negative impact"
//   > 100: "✅ Positive demand signal"
// Source tag: "IMD — India Meteorological Department"
// Border: red if < 90, green if > 100
```

**Card 2 — MSP (Wheat & Paddy)**
```tsx
// Group by year, show as BarChart comparing wheat vs paddy MSP
// Latest: most recent year's values
// Impact badge: "✅ +₹{increase} vs prior year — positive farmer income effect"
// Source tag: "Ministry of Agriculture, GoI"
```

**Card 3 — Diesel Price**
```tsx
// 24-month LineChart showing gradual increase
// Latest value: most recent diesel_price
// Impact badge: amber warning with trend direction
// Source tag: "PPAC India"
```

**Card 4 — Industry Sales (TMA)**
```tsx
// 24-month BarChart of industry_sales
// Overlay: flat line at 14.8% of industry = Sonalika market share
// Latest: most recent month value in Lakhs (divide by 100000)
// Source tag: "Tractor Manufacturers Association"
```

**Bottom Banner:**
```tsx
<div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mt-4 text-center">
  <p className="text-sm font-semibold text-blue-800">
    Your planning team tracks last year's sales.
  </p>
  <p className="text-sm text-blue-700 mt-1">
    Our model tracks 4 external signals that influence <em>this</em> year's sales —
    before your dealers report it.
  </p>
</div>
```

---

### Module 6 — Scenario Planner (`/scenario-planner`)

**Purpose:** Interactive "wow" moment. Sliders update live. Every output comes from real Prophet reruns.

**Layout:** Two-column. Left = sliders + presets. Right = live outputs.

**Left Panel — Sliders:**

```tsx
const [scenario, setScenario] = useState({
  monsoon_index:     84,    // default: current weak monsoon
  msp_change_pct:    0,
  diesel_change_pct: 0,
  market_growth_pct: 3,
})

// Preset buttons
const PRESETS = {
  'Good Monsoon Year': { monsoon_index: 108, msp_change_pct: 0, diesel_change_pct: 0, market_growth_pct: 3 },
  'Poor Monsoon Year': { monsoon_index: 76,  msp_change_pct: 0, diesel_change_pct: 0, market_growth_pct: 0 },
  'MSP Boost':         { monsoon_index: 84,  msp_change_pct: 15, diesel_change_pct: 0, market_growth_pct: 3 },
  'Reset':             { monsoon_index: 84,  msp_change_pct: 0, diesel_change_pct: 0, market_growth_pct: 3 },
}
```

Slider spec:
```tsx
// Slider 1 — Monsoon Index
// Range: 60–140 | Step: 1 | Label: "Monsoon Index (% of normal)"
// Show current value: big number with color (red if <85, amber 85-95, green >100)

// Slider 2 — MSP Change
// Range: -20 to +20 | Step: 1 | Label: "MSP Change (% vs current)"
// Show: +X% or -X% with sign

// Slider 3 — Diesel Price Change
// Range: -15 to +30 | Step: 1 | Label: "Diesel Price Change (%)"

// Slider 4 — Market Growth
// Range: -10 to +15 | Step: 1 | Label: "Market Growth Assumption (%)"
```

**Important — Debounce API calls:**
```typescript
// User moves slider → debounce 400ms → call mlClient.scenario()
// Do NOT call on every slider tick — Prophet reruns take 200–400ms
useEffect(() => {
  const timer = setTimeout(async () => {
    setLoading(true)
    try {
      const result = await mlClient.scenario({
        region: 'Punjab-Haryana',    // aggregate endpoint handles all regions
        model:  'Tiger DI 50',
        horizon_months: 6,
        ...scenario,
      })
      setScenarioResult(result)
    } finally {
      setLoading(false)
    }
  }, 400)
  return () => clearTimeout(timer)
}, [scenario])
```

**Right Panel — Live Output Cards:**

5 output cards, all update when scenario result arrives:

```
1. Revised Demand (next 6 months)
   Big number: scenario_total units
   Delta: +X% or -X% vs baseline (green/red)
   Subtext: "vs baseline of {baseline_total.toLocaleString()} units"

2. Most Impacted Region
   Region name (from top_region)
   Delta units: top_region_delta (red if negative)

3. Most Impacted Model
   Model name (from top_model)
   Delta units: top_model_delta

4. Production Adjustment Needed
   delta_units formatted with sign
   "units to add/remove from plan"

5. Financial Impact
   financial_cr formatted as ₹X Cr
   "at risk" if delta negative, "upside" if positive
```

Show loading spinner overlay on right panel while API call in flight.

**AI Insight:** Call after scenario result arrives. Pass scenario inputs + all 5 outputs.

---

## 13. Build Order

Follow this sequence exactly:

```
1.  Project setup + install + .env.local
2.  src/lib/types.ts
3.  src/lib/ml-client.ts
4.  src/lib/utils.ts
5.  Root layout (Sidebar + TopBar)
6.  src/app/page.tsx  → redirect to /command-center
7.  src/app/api/insight/route.ts  (Gemini — test with curl before wiring to UI)
8.  Shared components (KpiCard, AlertCard, AiInsightPanel, StatusBadge)
9.  Command Center page  — verify full data flow end to end
10. Demand Intelligence page  — most complex, do second
11. Inventory Health page
12. Production Planning page
13. Market Signals page
14. Scenario Planner page  — do last, most interactive
15. Final pass: loading skeletons, error boundaries, empty states
16. vercel deploy
```

---

## 14. Error Handling Rules

Every page that fetches from ML service must handle:
```tsx
// Loading state
if (loading) return <LoadingSkeleton />

// Error state — ML service cold start or down
if (error) return (
  <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
    <p className="text-red-700 font-semibold">Unable to reach ML service</p>
    <p className="text-red-500 text-sm mt-1">
      If this is a fresh deployment, the service may be warming up. Try again in 60 seconds.
    </p>
    <button onClick={retry} className="mt-3 px-4 py-2 bg-red-600 text-white rounded-lg text-sm">
      Retry
    </button>
  </div>
)
```

---

## 15. Critical Rules

1. **All ML data comes from the ML service** — never compute forecasts or inventory health in the frontend
2. **Gemini calls are server-side only** — never call Gemini from a page component
3. **Scenario planner debounces 400ms** — never call Prophet on every slider tick
4. **Before vs After is always a chart** — never two numbers in text
5. **Every ₹ risk figure** → `font-bold text-red-600`
6. **AI insight panels have yellow background** — always, no exceptions
7. **Inventory DMS note always visible** — never hide or remove this
8. **Loading skeletons everywhere** — LLM takes 1–3s, Prophet takes 200–400ms

---

## 16. Vercel Deployment

```bash
# Set environment variables in Vercel dashboard:
# ML_SERVICE_URL       = your Railway URL
# GEMINI_API_KEY       = your Gemini key
# NEXT_PUBLIC_SUPABASE_URL      = your Supabase URL
# NEXT_PUBLIC_SUPABASE_ANON_KEY = your Supabase anon key

vercel --prod
```

**Important:** `ML_SERVICE_URL` must NOT have `NEXT_PUBLIC_` prefix — it is used in
API routes only (server-side). Never expose the ML service URL to the browser.

---

*Frontend Instructions v1.0 | Sonalika Demand Intelligence | Dexian India*
