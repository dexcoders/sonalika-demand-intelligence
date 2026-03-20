'use client'

import { useEffect, useState, useCallback } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Legend,
} from 'recharts'
import { Skeleton } from '@/components/ui/skeleton'
import { KpiCard } from '@/components/shared/KpiCard'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { AiInsightPanel } from '@/components/shared/AiInsightPanel'
import { mlGet } from '@/lib/ml-browser'
import { fmtMonth, fmtUnits, fmtCr, fmtPct, cn } from '@/lib/utils'
import type { ForecastResponse } from '@/lib/types'

const MODELS = ['Tiger DI 35', 'Tiger DI 50', 'Tiger DI 75', 'Worldtrac 60']
const MODEL_PRICES: Record<string, number> = {
  'Tiger DI 35': 5.8, 'Tiger DI 50': 7.2, 'Tiger DI 75': 9.5, 'Worldtrac 60': 8.5,
}
const FACTORY_CAPACITY = 30000

type PlanRow = {
  month:          string
  model:          string
  current_plan:   number
  ai_recommended: number
  delta:          number
  status:         'overbuild' | 'underbuild' | 'on_track'
  risk_cr:        number
}

function computeStatus(delta: number, current: number): PlanRow['status'] {
  const pct = current > 0 ? Math.abs(delta) / current : 0
  if (delta < 0 && pct > 0.05) return 'overbuild'
  if (delta > 0 && pct > 0.05) return 'underbuild'
  return 'on_track'
}

export default function ProductionPlanningPage() {
  const [rows,    setRows]    = useState<PlanRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [insight,       setInsight]       = useState<string | null>(null)
  const [insightLoading, setInsightLoading] = useState(false)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const results = await Promise.all(
        MODELS.map(m =>
          mlGet<{ results: ForecastResponse[] }>('/forecast/all-regions', {
            model: m, horizon_months: 6,
          })
        )
      )

      const allRows: PlanRow[] = []
      results.forEach((result, mi) => {
        const modelName = MODELS[mi]
        const price     = MODEL_PRICES[modelName]
        if (!result.results.length) return
        const months = result.results[0].forecast.map(f => f.ds)

        months.forEach(ds => {
          const currentPlan   = result.results.reduce((sum, r) => {
            const fp = r.forecast.find(f => f.ds === ds)
            return sum + (fp?.units_naive || 0)
          }, 0)
          const aiRecommended = result.results.reduce((sum, r) => {
            const fp = r.forecast.find(f => f.ds === ds)
            return sum + (fp?.units_ai || 0)
          }, 0)
          const delta  = aiRecommended - currentPlan
          const status = computeStatus(delta, currentPlan)
          const risk_cr = Math.abs(delta) * price / 100

          allRows.push({
            month:          fmtMonth(ds),
            model:          modelName,
            current_plan:   currentPlan,
            ai_recommended: aiRecommended,
            delta,
            status,
            risk_cr,
          })
        })
      })

      setRows(allRows)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  useEffect(() => {
    if (!rows.length) return
    const top3 = [...rows]
      .filter(r => r.status !== 'on_track')
      .sort((a, b) => b.risk_cr - a.risk_cr)
      .slice(0, 3)

    const totalOverbuild  = rows.filter(r => r.status === 'overbuild').reduce((s, r) => s + Math.abs(r.delta), 0)
    const totalUnderbuild = rows.filter(r => r.status === 'underbuild').reduce((s, r) => s + r.delta, 0)
    const totalRisk       = rows.reduce((s, r) => s + r.risk_cr, 0)

    setInsightLoading(true)
    fetch('/api/insight', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        screen: 'production-planning',
        context: {
          total_overbuild_units:  totalOverbuild,
          total_underbuild_units: totalUnderbuild,
          total_risk_cr:          totalRisk.toFixed(2),
          top_deviations:         top3.map(r => ({
            month: r.month, model: r.model, delta: r.delta, status: r.status, risk_cr: r.risk_cr.toFixed(2),
          })),
        },
      }),
    })
      .then(r => r.json())
      .then(d => setInsight(d.insight))
      .catch(() => setInsight('AI insight temporarily unavailable.'))
      .finally(() => setInsightLoading(false))
  }, [rows])

  // Capacity utilisation by month
  const months = [...new Set(rows.map(r => r.month))]
  const capacityData = months.map(month => {
    const monthRows    = rows.filter(r => r.month === month)
    const currentTotal = monthRows.reduce((s, r) => s + r.current_plan, 0)
    const aiTotal      = monthRows.reduce((s, r) => s + r.ai_recommended, 0)
    return {
      month,
      currentPct: Math.round(currentTotal / FACTORY_CAPACITY * 100),
      aiPct:      Math.round(aiTotal      / FACTORY_CAPACITY * 100),
    }
  })

  // Summary KPIs
  const totalRiskCr      = rows.reduce((s, r) => s + r.risk_cr, 0)
  const overbuildCount   = rows.filter(r => r.status === 'overbuild').length
  const underbuildCount  = rows.filter(r => r.status === 'underbuild').length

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
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
      </div>
      <Skeleton className="h-52 rounded-xl" />
      <Skeleton className="h-64 rounded-xl" />
    </div>
  )

  return (
    <div className="space-y-6">

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 stagger-children">
        <KpiCard
          label="Overbuild Risks"
          value={String(overbuildCount)}
          subtext="Model-month combos above AI recommendation"
          color={overbuildCount > 0 ? 'red' : 'green'}
        />
        <KpiCard
          label="Underbuild Risks"
          value={String(underbuildCount)}
          subtext="Model-month combos below AI recommendation"
          color={underbuildCount > 0 ? 'amber' : 'green'}
        />
        <KpiCard
          label="Total ₹ Working Capital Risk"
          value={fmtCr(totalRiskCr)}
          subtext="Across all models · 6-month horizon"
          color="red"
        />
      </div>

      {/* Capacity Utilisation Chart */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6 animate-fade-in-up">
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-4">
          Factory Capacity Utilisation — Hoshiarpur Plant (30,000 units/month)
        </h2>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={capacityData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fontFamily: 'var(--font-ibm-plex-mono)', fill: '#94A3B8' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fontFamily: 'var(--font-ibm-plex-mono)', fill: '#94A3B8' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={v => `${v}%`}
              domain={[0, 120]}
              width={40}
            />
            <Tooltip
              contentStyle={{ background: '#1E293B', border: 'none', borderRadius: '8px', color: '#F8FAFC', fontSize: '12px', fontFamily: 'var(--font-ibm-plex-mono)' }}
              formatter={(v, name) => [`${v}%`, name === 'currentPct' ? 'Current Plan' : 'AI Recommended']}
            />
            <Legend
              wrapperStyle={{ fontSize: '11px', fontFamily: 'var(--font-ibm-plex-mono)' }}
              formatter={v => v === 'currentPct' ? 'Current Plan' : 'AI Recommended'}
            />
            <ReferenceLine y={75} stroke="#10B981" strokeDasharray="4 3" label={{ value: '75% min efficient', position: 'insideTopLeft', fontSize: 10, fill: '#10B981' }} />
            <ReferenceLine y={95} stroke="#EF4444" strokeDasharray="4 3" label={{ value: '95% risk zone', position: 'insideTopLeft', fontSize: 10, fill: '#EF4444' }} />
            <Bar dataKey="currentPct" fill="#9CA3AF" radius={[3, 3, 0, 0]} isAnimationActive />
            <Bar dataKey="aiPct"      fill="#0D9488" radius={[3, 3, 0, 0]} isAnimationActive />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Production Plan Table */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden animate-fade-in-up">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-widest">
            Production Plan — Current vs AI Recommended
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                {['Month', 'Model', 'Current Plan', 'AI Recommended', 'Delta', 'Status', '₹ Impact'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => {
                const rowKey = `${row.month}-${row.model}`
                const isOpen = expanded === rowKey
                return (
                  <>
                    <tr
                      key={rowKey}
                      onClick={() => setExpanded(isOpen ? null : rowKey)}
                      className={cn(
                        'border-b border-gray-50 cursor-pointer transition-colors',
                        'hover:bg-gray-50',
                        row.status === 'overbuild'  ? 'bg-red-50/40' :
                        row.status === 'underbuild' ? 'bg-amber-50/40' : ''
                      )}
                    >
                      <td className="font-data px-4 py-3 text-gray-700 text-xs">{row.month}</td>
                      <td className="px-4 py-3 font-medium text-gray-800 text-xs">{row.model}</td>
                      <td className="font-data px-4 py-3 text-gray-700">{fmtUnits(row.current_plan)}</td>
                      <td className="font-data px-4 py-3 text-teal-700 font-semibold">{fmtUnits(row.ai_recommended)}</td>
                      <td className={cn('font-data px-4 py-3 font-bold', row.delta > 0 ? 'text-green-600' : row.delta < 0 ? 'text-red-600' : 'text-gray-400')}>
                        {row.delta > 0 ? '+' : ''}{fmtUnits(row.delta)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className={cn('font-data px-4 py-3 font-bold text-xs', row.status === 'overbuild' ? 'text-red-600' : row.status === 'underbuild' ? 'text-amber-600' : 'text-gray-400')}>
                        {row.risk_cr > 0.01 ? fmtCr(row.risk_cr) : '—'}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr key={`${rowKey}-detail`} className="bg-gray-50">
                        <td colSpan={7} className="px-6 py-3">
                          <p className="text-xs text-gray-600">
                            <strong>{row.model}</strong> in {row.month}:&nbsp;
                            {row.status === 'overbuild'
                              ? `Current plan exceeds AI recommendation by ${Math.abs(row.delta).toLocaleString('en-IN')} units. At ₹${MODEL_PRICES[row.model]}L/unit, that is ${fmtCr(row.risk_cr)} in excess inventory if demand follows AI forecast.`
                              : row.status === 'underbuild'
                              ? `AI forecast is ${row.delta.toLocaleString('en-IN')} units higher than current plan. Risk of stockout — ${fmtCr(row.risk_cr)} in missed revenue.`
                              : 'Current plan is within ±5% of AI recommendation. No immediate action needed.'
                            }
                          </p>
                        </td>
                      </tr>
                    )}
                  </>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Historical Callout */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 animate-fade-in-up">
        <p className="text-sm font-semibold text-amber-800">📋 Historical Reference</p>
        <p className="text-sm text-amber-700 mt-1">
          In Rabi 2024, Tiger DI 50 was overproduced by ~2,100 units. At ₹7.2L per unit,
          that&apos;s{' '}
          <strong className="font-data text-red-600">₹15.1 Cr</strong>{' '}
          in excess inventory carried for 4+ months.
        </p>
      </div>

      {/* AI Insight */}
      <AiInsightPanel insight={insight} isLoading={insightLoading} screen="Production Planning" />

    </div>
  )
}
