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
    <header className="h-14 bg-white border-b border-gray-200 px-6 flex items-center justify-between shrink-0">
      <div>
        <h1 className="text-sm font-bold text-gray-900 tracking-tight">{info.title}</h1>
        <p className="text-xs text-gray-400 mt-0.5">{info.description}</p>
      </div>
      <div className="font-data text-xs text-gray-400 bg-gray-100 px-3 py-1.5 rounded-full border border-gray-200">
        Mar 2026
      </div>
    </header>
  )
}
