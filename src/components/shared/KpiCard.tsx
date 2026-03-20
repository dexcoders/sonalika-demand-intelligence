import { cn } from '@/lib/utils'

interface KpiCardProps {
  label:    string
  value:    string
  subtext?: string
  delta?:   string
  color?:   'red' | 'green' | 'amber' | 'blue' | 'teal' | 'default'
  icon?:    React.ReactNode
}

const colorMap: Record<string, string> = {
  red:     'text-red-600',
  green:   'text-green-600',
  amber:   'text-amber-600',
  blue:    'text-blue-600',
  teal:    'text-teal-600',
  default: 'text-gray-900',
}

export function KpiCard({
  label,
  value,
  subtext,
  delta,
  color = 'default',
  icon,
}: KpiCardProps) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-5 animate-fade-in-up">
      <div className="flex items-start justify-between">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest leading-tight">
          {label}
        </p>
        {icon && <div className="text-gray-400 mt-0.5">{icon}</div>}
      </div>
      <p className={cn('font-data text-3xl font-bold mt-2 leading-none', colorMap[color])}>
        {value}
      </p>
      {delta && (
        <p className="font-data text-xs text-gray-500 mt-1.5">{delta}</p>
      )}
      {subtext && (
        <p className="text-xs text-gray-400 mt-1">{subtext}</p>
      )}
    </div>
  )
}
