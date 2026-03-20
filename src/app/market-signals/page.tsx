'use client'

import { useEffect, useState, useCallback } from 'react'
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Legend,
} from 'recharts'
import { Skeleton } from '@/components/ui/skeleton'
import { mlGet } from '@/lib/ml-browser'
import { fmtMonth, monthName, cn } from '@/lib/utils'
import type { MarketSignal } from '@/lib/types'

const SONALIKA_SHARE = 0.148

function SignalCard({
  title, source, impactBadge, impactColor, children,
}: {
  title: string
  source: string
  impactBadge: string
  impactColor: 'red' | 'amber' | 'green' | 'blue'
  children: React.ReactNode
}) {
  const colorMap = {
    red:   'bg-red-50   text-red-700   border-red-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    green: 'bg-green-50 text-green-700 border-green-200',
    blue:  'bg-blue-50  text-blue-700  border-blue-200',
  }
  const borderMap = {
    red:   'border-red-200',
    amber: 'border-amber-200',
    green: 'border-green-200',
    blue:  'border-blue-200',
  }
  return (
    <div className={cn('bg-white border rounded-xl shadow-sm p-5 animate-fade-in-up', borderMap[impactColor])}>
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="font-semibold text-gray-800 text-sm">{title}</h3>
          <p className="text-xs text-gray-400 mt-0.5">Source: {source}</p>
        </div>
        <span className={cn('text-xs px-2 py-0.5 rounded-full border font-medium', colorMap[impactColor])}>
          {impactBadge}
        </span>
      </div>
      {children}
    </div>
  )
}

export default function MarketSignalsPage() {
  const [signals, setSignals] = useState<MarketSignal[]>([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await mlGet<{ signals: MarketSignal[] }>('/market-signals')
      setSignals(data.signals)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  if (error) return (
    <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center max-w-lg mx-auto mt-12">
      <p className="font-semibold text-red-700">Unable to reach ML service</p>
      <p className="text-red-500 text-sm mt-1">
        If this is a fresh deployment, the service may be warming up. Try again in 60 seconds.
      </p>
      <button onClick={fetchData} className="mt-3 px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700">
        Retry
      </button>
    </div>
  )

  if (loading) return (
    <div className="grid grid-cols-2 gap-4">
      {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-72 rounded-xl" />)}
    </div>
  )

  // Prepare chart data
  const chartBase = signals.map(s => ({
    label:          `${monthName(s.month)} ${String(s.year).slice(2)}`,
    monsoon:        s.monsoon_index,
    wheat:          s.msp_wheat,
    paddy:          s.msp_paddy,
    diesel:         s.diesel_price,
    industry:       s.industry_sales,
    sonalika_share: Math.round(s.industry_sales * SONALIKA_SHARE),
  }))

  // Latest values
  const latest = signals[signals.length - 1]

  // MSP by year (first entry per year)
  const mspByYear = signals
    .filter((s, i) => !signals.slice(0, i).some(p => p.year === s.year))
    .map(s => ({ year: String(s.year), wheat: s.msp_wheat, paddy: s.msp_paddy }))

  const latestMonsoon   = latest.monsoon_index
  const monsoonColor: 'red' | 'amber' | 'green' =
    latestMonsoon < 90 ? 'red' : latestMonsoon < 100 ? 'amber' : 'green'
  const monsoonBadge    = latestMonsoon < 85 ? '⚠ Significant negative impact' :
                          latestMonsoon < 95 ? '⚠ Moderate negative impact'   :
                          '✓ Positive demand signal'

  const mspPrior     = signals.find(s => s.year === 2025)?.msp_wheat || 0
  const mspLatest    = latest.msp_wheat
  const mspIncrease  = mspLatest - mspPrior
  const mspBadge     = mspIncrease > 0 ? `✓ +₹${mspIncrease}/quintal vs 2025` : 'Stable'

  const dieselFirst  = signals[0]?.diesel_price || 0
  const dieselBadge  = `↑ +₹${(latest.diesel_price - dieselFirst).toFixed(1)}/litre since Mar 2024`

  const industryLatest = (latest.industry_sales / 100000).toFixed(1)
  const sonalikaLatest = ((latest.industry_sales * SONALIKA_SHARE) / 1000).toFixed(1)

  const tooltipStyle = {
    background: '#1E293B', border: 'none', borderRadius: '8px',
    color: '#F8FAFC', fontSize: '12px', fontFamily: 'var(--font-ibm-plex-mono)',
  }
  const tickStyle = { fontSize: 10, fontFamily: 'var(--font-ibm-plex-mono)', fill: '#94A3B8' }

  return (
    <div className="space-y-6">

      {/* 2×2 Signal Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 stagger-children">

        {/* Card 1 — Monsoon Index */}
        <SignalCard
          title="Monsoon Index"
          source="IMD — India Meteorological Department"
          impactBadge={monsoonBadge}
          impactColor={monsoonColor}
        >
          <div className="flex items-baseline gap-2 mb-3">
            <span className={cn('font-data text-3xl font-bold', monsoonColor === 'red' ? 'text-red-600' : monsoonColor === 'amber' ? 'text-amber-600' : 'text-green-600')}>
              {latestMonsoon.toFixed(1)}
            </span>
            <span className="text-xs text-gray-500">% of normal</span>
          </div>
          <ResponsiveContainer width="100%" height={130}>
            <LineChart data={chartBase} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
              <XAxis dataKey="label" tick={tickStyle} tickLine={false} interval={3} />
              <YAxis tick={tickStyle} tickLine={false} axisLine={false} domain={[70, 115]} width={40} tickFormatter={v => `${v}`} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${Number(v).toFixed(1)}%`, 'Monsoon Index']} />
              <ReferenceLine y={100} stroke="#10B981" strokeDasharray="4 3" label={{ value: 'Normal', position: 'insideTopLeft', fontSize: 9, fill: '#10B981' }} />
              <Line type="monotone" dataKey="monsoon" stroke="#0D9488" strokeWidth={2} dot={false} isAnimationActive />
            </LineChart>
          </ResponsiveContainer>
        </SignalCard>

        {/* Card 2 — MSP */}
        <SignalCard
          title="MSP — Wheat & Paddy"
          source="Ministry of Agriculture, GoI"
          impactBadge={mspBadge}
          impactColor="green"
        >
          <div className="flex items-baseline gap-2 mb-3">
            <span className="font-data text-3xl font-bold text-green-600">
              ₹{mspLatest.toLocaleString('en-IN')}
            </span>
            <span className="text-xs text-gray-500">wheat MSP / quintal</span>
          </div>
          <ResponsiveContainer width="100%" height={130}>
            <BarChart data={mspByYear} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis dataKey="year" tick={tickStyle} tickLine={false} />
              <YAxis tick={tickStyle} tickLine={false} axisLine={false} domain={[2100, 2700]} width={40} tickFormatter={v => `₹${v}`} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [`₹${Number(v).toLocaleString('en-IN')}/q`, n === 'wheat' ? 'Wheat MSP' : 'Paddy MSP']} />
              <Legend wrapperStyle={{ fontSize: '10px', fontFamily: 'var(--font-ibm-plex-mono)' }} formatter={v => v === 'wheat' ? 'Wheat' : 'Paddy'} />
              <Bar dataKey="wheat" fill="#10B981" radius={[3, 3, 0, 0]} isAnimationActive />
              <Bar dataKey="paddy" fill="#0D9488" radius={[3, 3, 0, 0]} isAnimationActive />
            </BarChart>
          </ResponsiveContainer>
        </SignalCard>

        {/* Card 3 — Diesel Price */}
        <SignalCard
          title="Diesel Price"
          source="PPAC India"
          impactBadge={dieselBadge}
          impactColor="amber"
        >
          <div className="flex items-baseline gap-2 mb-3">
            <span className="font-data text-3xl font-bold text-amber-600">
              ₹{latest.diesel_price.toFixed(1)}
            </span>
            <span className="text-xs text-gray-500">per litre</span>
          </div>
          <ResponsiveContainer width="100%" height={130}>
            <LineChart data={chartBase} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
              <XAxis dataKey="label" tick={tickStyle} tickLine={false} interval={3} />
              <YAxis tick={tickStyle} tickLine={false} axisLine={false} domain={[89, 97]} width={40} tickFormatter={v => `${v}`} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`₹${Number(v).toFixed(1)}/L`, 'Diesel Price']} />
              <Line type="monotone" dataKey="diesel" stroke="#D97706" strokeWidth={2} dot={false} isAnimationActive />
            </LineChart>
          </ResponsiveContainer>
        </SignalCard>

        {/* Card 4 — Industry Sales */}
        <SignalCard
          title="Industry Sales (TMA)"
          source="Tractor Manufacturers Association"
          impactBadge={`Sonalika share: ~${sonalikaLatest}k units (${(SONALIKA_SHARE * 100).toFixed(1)}%)`}
          impactColor="blue"
        >
          <div className="flex items-baseline gap-2 mb-3">
            <span className="font-data text-3xl font-bold text-blue-600">
              {industryLatest}L
            </span>
            <span className="text-xs text-gray-500">units / month</span>
          </div>
          <ResponsiveContainer width="100%" height={130}>
            <BarChart data={chartBase} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis dataKey="label" tick={tickStyle} tickLine={false} interval={3} />
              <YAxis tick={tickStyle} tickLine={false} axisLine={false} width={45} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => [Number(v).toLocaleString('en-IN'), 'Industry Units']} />
              <ReferenceLine
                y={latest.industry_sales * SONALIKA_SHARE}
                stroke="#1E3A5F"
                strokeDasharray="4 3"
                label={{ value: `Sonalika ${(SONALIKA_SHARE * 100).toFixed(1)}%`, position: 'insideTopLeft', fontSize: 9, fill: '#1E3A5F' }}
              />
              <Bar dataKey="industry" fill="#3B82F6" radius={[2, 2, 0, 0]} isAnimationActive />
            </BarChart>
          </ResponsiveContainer>
        </SignalCard>

      </div>

      {/* Bottom Banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-center animate-fade-in">
        <p className="text-sm font-semibold text-blue-800">
          Your planning team tracks last year&apos;s sales.
        </p>
        <p className="text-sm text-blue-700 mt-1">
          Our model tracks 4 external signals that influence <em>this</em> year&apos;s sales —
          before your dealers report it.
        </p>
      </div>

    </div>
  )
}
