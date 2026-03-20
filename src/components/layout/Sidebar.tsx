'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  TrendingUp,
  Factory,
  Warehouse,
  BarChart2,
  Sliders,
} from 'lucide-react'

const NAV = [
  { href: '/command-center',      label: 'Command Center',      icon: LayoutDashboard },
  { href: '/demand-intelligence', label: 'Demand Intelligence', icon: TrendingUp      },
  { href: '/production-planning', label: 'Production Planning', icon: Factory         },
  { href: '/inventory-health',    label: 'Inventory Health',    icon: Warehouse       },
  { href: '/market-signals',      label: 'Market Signals',      icon: BarChart2       },
  { href: '/scenario-planner',    label: 'Scenario Planner',    icon: Sliders         },
]

export function Sidebar() {
  const path = usePathname()

  return (
    <aside className="w-60 shrink-0 bg-[#1E3A5F] flex flex-col h-full">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/10">
        <p className="text-white font-bold text-sm leading-snug tracking-tight">
          Sonalika Demand<br />Intelligence
        </p>
        <p className="text-white/40 text-xs mt-1.5 tracking-wide uppercase font-medium">
          Powered by Dexian AI
        </p>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = path.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150',
                active
                  ? 'bg-teal-600/20 text-teal-300 border-l-2 border-teal-400 pl-[10px]'
                  : 'text-white/55 hover:text-white hover:bg-white/5 border-l-2 border-transparent'
              )}
            >
              <Icon size={15} className="shrink-0" />
              <span className="font-medium">{label}</span>
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="px-5 py-4 border-t border-white/10">
        <p className="text-white/25 text-xs font-data">Data as of Mar 2026</p>
      </div>
    </aside>
  )
}
