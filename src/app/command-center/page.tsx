'use client'

import { useEffect, useState, useCallback } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { KpiCard } from '@/components/shared/KpiCard'
import { AlertCard } from '@/components/shared/AlertCard'
import { AiInsightPanel } from '@/components/shared/AiInsightPanel'
import { mlGet } from '@/lib/ml-browser'
import { fmtCr, fmtUnits } from '@/lib/utils'
import type { InventoryResponse, InventoryHealth } from '@/lib/types'
import { AlertTriangle, TrendingDown, Activity, IndianRupee } from 'lucide-react'

function buildAlerts(health: InventoryHealth[]) {
  return health
    .filter(h => h.status !== 'healthy')
    .sort((a, b) => Math.abs(b.deviation_pct) - Math.abs(a.deviation_pct))
    .slice(0, 4)
    .map(h => ({
      severity:    (h.status === 'overstock' ? 'red' : 'amber') as 'red' | 'amber' | 'green',
      region:      h.region,
      model:       h.model,
      description: h.status === 'overstock'
        ? `Inventory ${h.deviation_pct.toFixed(0)}% above optimal. Weak monsoon index suppressing demand.`
        : `Stock ${Math.abs(h.deviation_pct).toFixed(0)}% below optimal. ${h.days_of_cover ?? '?'} days of cover remaining.`,
      impact:      h.risk_cr > 0 ? `${fmtCr(h.risk_cr)} at risk` : 'Demand shortfall risk',
      ctaLabel:    'View Inventory',
      ctaHref:     '/inventory-health',
    }))
}

export default function CommandCenterPage() {
  const [data,    setData]    = useState<InventoryResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)
  const [insight,    setInsight]    = useState<string | null>(null)
  const [insightLoading, setInsightLoading] = useState(false)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const inv = await mlGet<InventoryResponse>('/inventory', { horizon_months: 6 })
      setData(inv)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  // Fetch AI insight after data loads
  useEffect(() => {
    if (!data) return
    const alerts = buildAlerts(data.health)
    const ctx = {
      health_score:          data.summary.health_score,
      total_risk_cr:         data.summary.total_risk_cr,
      action_count:          data.summary.action_count,
      overstock_count:       data.summary.overstock_count,
      understock_count:      data.summary.understock_count,
      top_alerts:            alerts.slice(0, 3).map(a => ({
        region: a.region, model: a.model, status: a.severity, impact: a.impact,
      })),
      recommendations_count: data.recommendations.length,
      top_saving_cr:         data.summary.total_saving_cr,
    }
    setInsightLoading(true)
    fetch('/api/insight', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ screen: 'command-center', context: ctx }),
    })
      .then(r => r.json())
      .then(d => setInsight(d.insight))
      .catch(() => setInsight('AI insight temporarily unavailable.'))
      .finally(() => setInsightLoading(false))
  }, [data])

  if (error) return (
    <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center max-w-lg mx-auto mt-12">
      <p className="font-semibold text-red-700">Unable to reach ML service</p>
      <p className="text-red-500 text-sm mt-1">
        If this is a fresh deployment, the service may be warming up. Try again in 60 seconds.
      </p>
      <button
        onClick={fetchData}
        className="mt-3 px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 transition-colors"
      >
        Retry
      </button>
    </div>
  )

  if (loading) return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
      </div>
      <div className="space-y-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
      </div>
      <Skeleton className="h-24 rounded-xl" />
    </div>
  )

  if (!data) return null

  const alerts  = buildAlerts(data.health)
  const summary = data.summary
  // 90-day units forecast: sum of all regional AI-optimised targets ÷ 2
  const forecastUnits90d = Math.round(
    data.health.reduce((s, h) => s + h.optimal, 0) / 2
  )
  const scoreColor = summary.health_score >= 80 ? 'green' : summary.health_score >= 60 ? 'amber' : 'red'

  return (
    <div className="space-y-6">

      {/* Status bar */}
      <div className="flex items-center gap-3 text-xs text-gray-500">
        <span className="font-data font-medium text-gray-700">Live — Mar 2026</span>
        <span className="h-3 w-px bg-gray-300" />
        <span>{summary.action_count} alerts requiring action</span>
        <span className="h-3 w-px bg-gray-300" />
        <span className="font-data font-bold text-red-600">{fmtCr(summary.total_risk_cr)} at risk</span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 stagger-children">
        <KpiCard
          label="Units Forecast · 90 days"
          value={fmtUnits(forecastUnits90d)}
          subtext="AI demand forecast across all regions"
          color="default"
          icon={<Activity size={16} />}
        />
        <KpiCard
          label="Inventory Health Score"
          value={`${summary.health_score.toFixed(1)}`}
          subtext="Optimal = 100"
          delta={summary.health_score >= 80 ? '↑ Above threshold' : '↓ Needs attention'}
          color={scoreColor}
          icon={<TrendingDown size={16} />}
        />
        <KpiCard
          label="Alerts Requiring Action"
          value={String(summary.action_count)}
          subtext={`${summary.overstock_count} overstock · ${summary.understock_count} understock`}
          color={summary.action_count > 0 ? 'red' : 'green'}
          icon={<AlertTriangle size={16} />}
        />
        <KpiCard
          label="₹ At Risk"
          value={fmtCr(summary.total_risk_cr)}
          subtext={`${fmtCr(summary.total_saving_cr)} recoverable via rebalancing`}
          color="red"
          icon={<IndianRupee size={16} />}
        />
      </div>

      {/* Active Alerts */}
      <section>
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3">
          Active Alerts
        </h2>
        <div className="space-y-2 stagger-children">
          {alerts.map((a, i) => (
            <AlertCard key={i} {...a} />
          ))}
        </div>
      </section>

      {/* AI Insight */}
      <AiInsightPanel
        insight={insight}
        isLoading={insightLoading}
        screen="Command Center"
      />

    </div>
  )
}
