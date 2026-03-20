'use client'

import { useEffect, useState, useCallback } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { KpiCard } from '@/components/shared/KpiCard'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { AiInsightPanel } from '@/components/shared/AiInsightPanel'
import { mlGet } from '@/lib/ml-browser'
import { fmtCr, fmtUnits, cn } from '@/lib/utils'
import type { InventoryResponse, InventoryHealth, Recommendation } from '@/lib/types'
import { ArrowRight, AlertTriangle, TrendingUp, Package } from 'lucide-react'

const REGIONS = ['Punjab-Haryana', 'UP-Bihar', 'MP-Rajasthan', 'Maharashtra-Gujarat', 'South']

function regionOverallStatus(items: InventoryHealth[]): string {
  if (items.some(i => i.status === 'understock')) return 'understock'
  if (items.some(i => i.status === 'overstock'))  return 'overstock'
  return 'healthy'
}

function RegionCard({ region, items }: { region: string; items: InventoryHealth[] }) {
  const overall = regionOverallStatus(items)
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 animate-fade-in-up">
      <div className="flex justify-between items-center mb-4">
        <h3 className="font-semibold text-gray-800 text-sm">{region}</h3>
        <StatusBadge status={overall} />
      </div>
      <div className="space-y-3.5">
        {items.map(item => (
          <div key={item.model}>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-gray-600 font-medium">{item.model}</span>
              <span className={cn(
                'font-data font-semibold',
                item.status === 'overstock'  ? 'text-red-600' :
                item.status === 'understock' ? 'text-amber-600' : 'text-gray-500'
              )}>
                {item.available.toLocaleString('en-IN')} / {item.optimal.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-700',
                  item.status === 'overstock'  ? 'bg-red-400' :
                  item.status === 'understock' ? 'bg-amber-400' : 'bg-green-400'
                )}
                style={{ width: `${Math.min(item.ratio * 100, 100)}%` }}
              />
            </div>
            {item.risk_cr > 0 && (
              <p className="font-data text-xs font-bold text-red-600 mt-0.5">
                {fmtCr(item.risk_cr)} at risk
              </p>
            )}
            {item.days_of_cover !== null && item.status === 'understock' && (
              <p className="font-data text-xs text-amber-600 mt-0.5">
                {item.days_of_cover}d cover remaining
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function RecCard({ rec, idx }: { rec: Recommendation; idx: number }) {
  return (
    <div
      className="bg-teal-50 border border-teal-200 rounded-xl p-4 animate-fade-in-up"
      style={{ animationDelay: `${idx * 80}ms` }}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <p className="font-semibold text-sm text-teal-800">
            Move {rec.units.toLocaleString('en-IN')} units · {rec.model}
          </p>
          <div className="flex items-center gap-2 mt-1 text-sm text-gray-600">
            <span>{rec.from_region}</span>
            <ArrowRight size={13} className="text-teal-500 shrink-0" />
            <span>{rec.to_region}</span>
          </div>
          <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">{rec.rationale}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="font-data text-lg font-bold text-teal-700">{fmtCr(rec.saving_cr)}</p>
          <p className="text-xs text-gray-500">potential saving</p>
          <div className="mt-1.5">
            <StatusBadge status={rec.priority} />
          </div>
        </div>
      </div>
    </div>
  )
}

export default function InventoryHealthPage() {
  const [data,    setData]    = useState<InventoryResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)
  const [insight,       setInsight]       = useState<string | null>(null)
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

  useEffect(() => {
    if (!data) return
    const top2 = [...data.recommendations]
      .sort((a, b) => b.saving_cr - a.saving_cr)
      .slice(0, 2)

    setInsightLoading(true)
    fetch('/api/insight', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        screen: 'inventory-health',
        context: {
          health_score:      data.summary.health_score,
          total_risk_cr:     data.summary.total_risk_cr,
          total_saving_cr:   data.summary.total_saving_cr,
          overstock_count:   data.summary.overstock_count,
          understock_count:  data.summary.understock_count,
          top_recommendations: top2.map(r => ({
            model: r.model, from: r.from_region, to: r.to_region,
            units: r.units, saving_cr: r.saving_cr,
          })),
        },
      }),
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
      <button onClick={fetchData} className="mt-3 px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700">
        Retry
      </button>
    </div>
  )

  if (loading) return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
      </div>
      <div className="grid grid-cols-3 gap-4">
        {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-56 rounded-xl" />)}
      </div>
      <Skeleton className="h-32 rounded-xl" />
    </div>
  )

  if (!data) return null

  const { summary, health, recommendations } = data

  // Group health by region
  const byRegion = REGIONS.reduce<Record<string, InventoryHealth[]>>((acc, r) => {
    acc[r] = health.filter(h => h.region === r)
    return acc
  }, {})

  const sortedRecs = [...recommendations].sort((a, b) => b.saving_cr - a.saving_cr)
  const scoreColor = summary.health_score >= 80 ? 'green' : summary.health_score >= 60 ? 'amber' : 'red'

  return (
    <div className="space-y-6">

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 stagger-children">
        <KpiCard
          label="Inventory Health Score"
          value={`${summary.health_score.toFixed(1)}`}
          subtext="Optimal = 100"
          color={scoreColor}
          icon={<TrendingUp size={16} />}
        />
        <KpiCard
          label="Total ₹ At Risk"
          value={fmtCr(summary.total_risk_cr)}
          subtext="Overstock + stockout exposure"
          color="red"
          icon={<AlertTriangle size={16} />}
        />
        <KpiCard
          label="Overstock Regions"
          value={String(summary.overstock_count)}
          subtext={`${summary.understock_count} understocked`}
          color={summary.overstock_count > 0 ? 'red' : 'green'}
          icon={<Package size={16} />}
        />
        <KpiCard
          label="Actions Available"
          value={String(summary.action_count)}
          subtext={`${fmtCr(summary.total_saving_cr)} recoverable`}
          color="teal"
          icon={<ArrowRight size={16} />}
        />
      </div>

      {/* Region Health Grid */}
      <section>
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3">
          Regional Inventory Status
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 stagger-children">
          {REGIONS.filter(r => byRegion[r]?.length > 0).map(region => (
            <RegionCard key={region} region={region} items={byRegion[region]} />
          ))}
        </div>
      </section>

      {/* Rebalancing Recommendations */}
      {sortedRecs.length > 0 && (
        <section>
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3">
            Rebalancing Recommendations
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {sortedRecs.map((rec, i) => (
              <RecCard key={i} rec={rec} idx={i} />
            ))}
          </div>
        </section>
      )}

      {/* AI Insight */}
      <AiInsightPanel insight={insight} isLoading={insightLoading} screen="Inventory Health" />

      {/* DMS Note — always visible */}
      <p className="text-xs text-gray-400 italic">
        📌 Inventory shown at regional warehouse / factory dispatch level.
        Dealer-level granularity available upon DMS integration.
      </p>

    </div>
  )
}
