'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from 'recharts'
import { Skeleton } from '@/components/ui/skeleton'
import { AiInsightPanel } from '@/components/shared/AiInsightPanel'
import { mlPost } from '@/lib/ml-browser'
import { fmtUnits, fmtCr, fmtPct, cn } from '@/lib/utils'
import type { ScenarioAggregateResponse } from '@/lib/types'

// ── Types ────────────────────────────────────────────────────────────────────

interface ScenarioInputs {
  monsoon_index:     number
  msp_change_pct:    number
  diesel_change_pct: number
  market_growth_pct: number
}

// ── Presets ──────────────────────────────────────────────────────────────────

const PRESETS: Record<string, ScenarioInputs> = {
  'Good Monsoon': { monsoon_index: 108, msp_change_pct: 0,  diesel_change_pct: 0, market_growth_pct: 3 },
  'Poor Monsoon': { monsoon_index: 76,  msp_change_pct: 0,  diesel_change_pct: 0, market_growth_pct: 0 },
  'MSP Boost':    { monsoon_index: 84,  msp_change_pct: 15, diesel_change_pct: 0, market_growth_pct: 3 },
  'Reset':        { monsoon_index: 84,  msp_change_pct: 0,  diesel_change_pct: 0, market_growth_pct: 3 },
}

const DEFAULT_INPUTS: ScenarioInputs = PRESETS['Reset']

// ── Sub-components ────────────────────────────────────────────────────────────

function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  format,
  color,
  onChange,
}: {
  label:    string
  value:    number
  min:      number
  max:      number
  step?:    number
  format:   (v: number) => string
  color:    'teal' | 'red' | 'amber' | 'blue'
  onChange: (v: number) => void
}) {
  const colorClass = {
    teal:  'text-teal-600',
    red:   'text-red-600',
    amber: 'text-amber-600',
    blue:  'text-blue-600',
  }[color]

  const pct = ((value - min) / (max - min)) * 100

  return (
    <div className="mb-5">
      <div className="flex justify-between items-baseline mb-2">
        <label className="text-xs font-semibold text-gray-600 uppercase tracking-widest">{label}</label>
        <span className={cn('font-data text-xl font-bold', colorClass)}>{format(value)}</span>
      </div>
      <div className="relative">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={e => onChange(Number(e.target.value))}
          className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-gray-200"
          style={{
            background: `linear-gradient(to right, ${
              color === 'teal' ? '#0D9488' : color === 'amber' ? '#D97706' : color === 'red' ? '#DC2626' : '#2563EB'
            } 0%, ${
              color === 'teal' ? '#0D9488' : color === 'amber' ? '#D97706' : color === 'red' ? '#DC2626' : '#2563EB'
            } ${pct}%, #E2E8F0 ${pct}%, #E2E8F0 100%)`,
          }}
        />
        <div className="flex justify-between text-xs text-gray-400 mt-1 font-data">
          <span>{format(min)}</span>
          <span>{format(max)}</span>
        </div>
      </div>
    </div>
  )
}

function OutputCard({
  label,
  value,
  subtext,
  delta,
  isPositiveDelta,
  color = 'default',
  loading,
}: {
  label:            string
  value:            string
  subtext?:         string
  delta?:           string
  isPositiveDelta?: boolean
  color?:           'red' | 'green' | 'teal' | 'amber' | 'default'
  loading:          boolean
}) {
  const colorClass = {
    red:     'text-red-600',
    green:   'text-green-600',
    teal:    'text-teal-600',
    amber:   'text-amber-600',
    default: 'text-gray-900',
  }[color]

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4">
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1">{label}</p>
      {loading ? (
        <div className="space-y-2 mt-2">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-3 w-24" />
        </div>
      ) : (
        <>
          <p className={cn('font-data text-2xl font-bold leading-none mt-1', colorClass)}>{value}</p>
          {delta && (
            <p className={cn('font-data text-sm font-semibold mt-1', isPositiveDelta ? 'text-green-600' : 'text-red-600')}>
              {delta}
            </p>
          )}
          {subtext && <p className="text-xs text-gray-400 mt-1">{subtext}</p>}
        </>
      )}
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function ScenarioPlannerPage() {
  const [inputs,  setInputs]  = useState<ScenarioInputs>(DEFAULT_INPUTS)
  const [result,  setResult]  = useState<ScenarioAggregateResponse | null>(null)
  const [loading, setLoading] = useState(true)   // right panel loading
  const [error,   setError]   = useState<string | null>(null)
  const [insight,       setInsight]       = useState<string | null>(null)
  const [insightLoading, setInsightLoading] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  // ── Debounced scenario call ──────────────────────────────────────────────
  const runScenario = useCallback(async (inp: ScenarioInputs) => {
    // Abort any in-flight request
    if (abortRef.current) abortRef.current.abort()
    abortRef.current = new AbortController()

    setLoading(true)
    setError(null)
    setInsight(null)

    try {
      const res = await mlPost<ScenarioAggregateResponse>('/scenario/aggregate', {
        region:            'Punjab-Haryana',
        model:             'Tiger DI 50',
        horizon_months:    6,
        monsoon_index:     inp.monsoon_index,
        msp_change_pct:    inp.msp_change_pct,
        diesel_change_pct: inp.diesel_change_pct,
        market_growth_pct: inp.market_growth_pct,
      })
      setResult(res)
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        setError(e instanceof Error ? e.message : 'Unknown error')
      }
    } finally {
      setLoading(false)
    }
  }, [])

  // Debounce: wait 400ms after last slider change
  useEffect(() => {
    const timer = setTimeout(() => runScenario(inputs), 400)
    return () => clearTimeout(timer)
  }, [inputs, runScenario])

  // Fetch AI insight when result arrives
  useEffect(() => {
    if (!result) return
    setInsightLoading(true)
    fetch('/api/insight', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        screen: 'scenario-planner',
        context: {
          inputs,
          baseline_total: result.baseline_total,
          scenario_total: result.scenario_total,
          delta_units:    result.delta_units,
          delta_pct:      result.delta_pct,
          financial_cr:   result.financial_cr,
          top_region:     result.top_region,
          top_model:      result.top_model,
          region_impacts: result.region_impacts,
          model_impacts:  result.model_impacts,
        },
      }),
    })
      .then(r => r.json())
      .then(d => setInsight(d.insight))
      .catch(() => setInsight('AI insight temporarily unavailable.'))
      .finally(() => setInsightLoading(false))
  }, [result, inputs])

  // ── Helpers ──────────────────────────────────────────────────────────────
  const setPreset = (name: string) => {
    setInputs({ ...PRESETS[name] })
  }

  const updateInput = (key: keyof ScenarioInputs) => (v: number) => {
    setInputs(prev => ({ ...prev, [key]: v }))
  }

  // Impact breakdown bar data
  const regionImpactData = result
    ? Object.entries(result.region_impacts).map(([k, v]) => ({
        name:  k.split('-')[0],   // short name
        delta: v,
      }))
    : []

  const modelImpactData = result
    ? Object.entries(result.model_impacts).map(([k, v]) => ({
        name:  k.replace('Tiger ', '').replace('Worldtrac ', 'WT '),
        delta: v,
      }))
    : []

  const isPositive = result ? result.delta_units >= 0 : false
  const tooltipStyle = {
    background: '#1E293B', border: 'none', borderRadius: '8px',
    color: '#F8FAFC', fontSize: '11px', fontFamily: 'var(--font-ibm-plex-mono)',
  }

  // ── Monsoon colour ───────────────────────────────────────────────────────
  const monsoonColor: 'teal' | 'amber' | 'red' =
    inputs.monsoon_index > 100 ? 'teal' :
    inputs.monsoon_index >= 85  ? 'amber' : 'red'

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-full">

      {/* ── LEFT PANEL: Inputs ─────────────────────────────────────────── */}
      <div className="lg:w-80 shrink-0 space-y-5">

        {/* Presets */}
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3">
            Scenario Presets
          </p>
          <div className="grid grid-cols-2 gap-2">
            {Object.keys(PRESETS).map(name => (
              <button
                key={name}
                onClick={() => setPreset(name)}
                className={cn(
                  'text-xs font-medium px-3 py-2 rounded-lg border transition-all duration-150',
                  name === 'Reset'
                    ? 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    : name === 'Good Monsoon'
                    ? 'border-teal-200 text-teal-700 hover:bg-teal-50'
                    : name === 'Poor Monsoon'
                    ? 'border-red-200 text-red-700 hover:bg-red-50'
                    : 'border-amber-200 text-amber-700 hover:bg-amber-50'
                )}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        {/* Sliders */}
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-4">
            Scenario Variables
          </p>

          <SliderRow
            label="Monsoon Index (% of normal)"
            value={inputs.monsoon_index}
            min={60}
            max={140}
            color={monsoonColor}
            format={v => `${v}%`}
            onChange={updateInput('monsoon_index')}
          />

          <SliderRow
            label="MSP Change (% vs current)"
            value={inputs.msp_change_pct}
            min={-20}
            max={20}
            color="amber"
            format={v => `${v >= 0 ? '+' : ''}${v}%`}
            onChange={updateInput('msp_change_pct')}
          />

          <SliderRow
            label="Diesel Price Change (%)"
            value={inputs.diesel_change_pct}
            min={-15}
            max={30}
            color="red"
            format={v => `${v >= 0 ? '+' : ''}${v}%`}
            onChange={updateInput('diesel_change_pct')}
          />

          <SliderRow
            label="Market Growth Assumption (%)"
            value={inputs.market_growth_pct}
            min={-10}
            max={15}
            color="blue"
            format={v => `${v >= 0 ? '+' : ''}${v}%`}
            onChange={updateInput('market_growth_pct')}
          />
        </div>

        {/* Current inputs summary */}
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">
            Active Overrides
          </p>
          <div className="space-y-1.5 font-data text-xs">
            <div className="flex justify-between">
              <span className="text-gray-500">Monsoon Index</span>
              <span className={cn('font-semibold', monsoonColor === 'red' ? 'text-red-600' : monsoonColor === 'amber' ? 'text-amber-600' : 'text-teal-600')}>
                {inputs.monsoon_index}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">MSP Change</span>
              <span className={cn('font-semibold', inputs.msp_change_pct >= 0 ? 'text-green-600' : 'text-red-600')}>
                {inputs.msp_change_pct >= 0 ? '+' : ''}{inputs.msp_change_pct}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Diesel Change</span>
              <span className={cn('font-semibold', inputs.diesel_change_pct <= 0 ? 'text-green-600' : 'text-red-600')}>
                {inputs.diesel_change_pct >= 0 ? '+' : ''}{inputs.diesel_change_pct}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Market Growth</span>
              <span className={cn('font-semibold', inputs.market_growth_pct >= 0 ? 'text-green-600' : 'text-red-600')}>
                {inputs.market_growth_pct >= 0 ? '+' : ''}{inputs.market_growth_pct}%
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* ── RIGHT PANEL: Outputs ──────────────────────────────────────────── */}
      <div className="flex-1 space-y-4">

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-center">
            <p className="text-red-700 text-sm font-semibold">Unable to reach ML service</p>
            <p className="text-red-500 text-xs mt-1">
              If this is a fresh deployment, the service may be warming up. Try again in 60 seconds.
            </p>
          </div>
        )}

        {/* 5 Output Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <OutputCard
            label="Revised Demand · 6 months"
            value={result ? fmtUnits(result.scenario_total) : '—'}
            subtext={result ? `vs baseline of ${fmtUnits(result.baseline_total)} units` : undefined}
            delta={result ? fmtPct(result.delta_pct) : undefined}
            isPositiveDelta={isPositive}
            color={isPositive ? 'green' : 'red'}
            loading={loading}
          />
          <OutputCard
            label="Most Impacted Region"
            value={result ? result.top_region.split('-')[0] : '—'}
            subtext={result ? `${result.top_region}` : undefined}
            delta={result ? `${result.top_region_delta >= 0 ? '+' : ''}${fmtUnits(result.top_region_delta)} units` : undefined}
            isPositiveDelta={result ? result.top_region_delta >= 0 : false}
            loading={loading}
          />
          <OutputCard
            label="Most Impacted Model"
            value={result ? result.top_model.replace('Tiger ', '').replace('Worldtrac ', 'WT ') : '—'}
            subtext={result ? result.top_model : undefined}
            delta={result ? `${result.top_model_delta >= 0 ? '+' : ''}${fmtUnits(result.top_model_delta)} units` : undefined}
            isPositiveDelta={result ? result.top_model_delta >= 0 : false}
            loading={loading}
          />
          <OutputCard
            label="Production Adjustment"
            value={result ? `${result.delta_units >= 0 ? '+' : ''}${fmtUnits(result.delta_units)}` : '—'}
            subtext={result ? (result.delta_units < 0 ? 'units to remove from plan' : 'units to add to plan') : undefined}
            color={result ? (result.delta_units >= 0 ? 'teal' : 'red') : 'default'}
            loading={loading}
          />
          <OutputCard
            label="Financial Impact"
            value={result ? fmtCr(result.financial_cr) : '—'}
            subtext={result ? (result.delta_units < 0 ? 'at risk from demand shortfall' : 'upside opportunity') : undefined}
            color={result ? (result.delta_units < 0 ? 'red' : 'teal') : 'default'}
            loading={loading}
          />
        </div>

        {/* Impact Breakdown Charts */}
        {!loading && result && (
          <div className="grid grid-cols-2 gap-4 animate-fade-in-up">

            {/* Region Impact */}
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3">
                Impact by Region
              </p>
              <ResponsiveContainer width="100%" height={140}>
                <BarChart data={regionImpactData} layout="vertical" margin={{ top: 0, right: 20, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 10, fontFamily: 'var(--font-ibm-plex-mono)', fill: '#94A3B8' }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={v => fmtUnits(v)}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fontSize: 10, fontFamily: 'var(--font-ibm-plex-mono)', fill: '#64748B' }}
                    tickLine={false}
                    axisLine={false}
                    width={55}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v) => [`${Number(v) >= 0 ? '+' : ''}${fmtUnits(Number(v))}`, 'Delta']}
                  />
                  <Bar dataKey="delta" radius={[0, 3, 3, 0]} isAnimationActive>
                    {regionImpactData.map((d, i) => (
                      <Cell key={i} fill={d.delta >= 0 ? '#0D9488' : '#DC2626'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Model Impact */}
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3">
                Impact by Model
              </p>
              <ResponsiveContainer width="100%" height={140}>
                <BarChart data={modelImpactData} layout="vertical" margin={{ top: 0, right: 20, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 10, fontFamily: 'var(--font-ibm-plex-mono)', fill: '#94A3B8' }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={v => fmtUnits(v)}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fontSize: 10, fontFamily: 'var(--font-ibm-plex-mono)', fill: '#64748B' }}
                    tickLine={false}
                    axisLine={false}
                    width={55}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v) => [`${Number(v) >= 0 ? '+' : ''}${fmtUnits(Number(v))}`, 'Delta']}
                  />
                  <Bar dataKey="delta" radius={[0, 3, 3, 0]} isAnimationActive>
                    {modelImpactData.map((d, i) => (
                      <Cell key={i} fill={d.delta >= 0 ? '#0D9488' : '#DC2626'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

          </div>
        )}

        {/* Loading overlay for breakdown charts */}
        {loading && (
          <div className="grid grid-cols-2 gap-4">
            <Skeleton className="h-48 rounded-xl" />
            <Skeleton className="h-48 rounded-xl" />
          </div>
        )}

        {/* AI Insight */}
        <AiInsightPanel
          insight={insight}
          isLoading={insightLoading}
          screen="Scenario Planner"
        />

      </div>
    </div>
  )
}
