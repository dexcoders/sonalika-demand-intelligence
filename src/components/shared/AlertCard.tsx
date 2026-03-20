import { cn } from '@/lib/utils'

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

export function AlertCard({
  severity,
  region,
  model,
  description,
  impact,
  ctaLabel,
  ctaHref,
}: AlertCardProps) {
  const cfg = severityConfig[severity]
  return (
    <div
      className={cn(
        'border-l-4 rounded-r-xl p-4 flex items-start justify-between animate-slide-in-left',
        cfg.border,
        cfg.bg
      )}
    >
      <div className="flex gap-3">
        <span className="text-base mt-0.5 shrink-0">{cfg.icon}</span>
        <div>
          <p className="font-semibold text-sm text-gray-800 tracking-tight">
            {region}&nbsp;&nbsp;·&nbsp;&nbsp;
            <span className="font-data text-xs text-gray-600">{model}</span>
          </p>
          <p className="text-sm text-gray-600 mt-0.5">{description}</p>
          <p className="font-data text-sm font-bold text-red-600 mt-1">{impact}</p>
        </div>
      </div>
      <a
        href={ctaHref}
        className={cn(
          'ml-4 shrink-0 text-xs bg-white border border-gray-200',
          'hover:bg-gray-50 px-3 py-1.5 rounded-lg font-medium text-gray-700',
          'transition-colors duration-150'
        )}
      >
        {ctaLabel} →
      </a>
    </div>
  )
}
