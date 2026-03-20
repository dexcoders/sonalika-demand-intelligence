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
  const c = config[status] ?? {
    bg: 'bg-gray-100',
    text: 'text-gray-700',
    label: status,
  }
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold tracking-wide uppercase',
        c.bg,
        c.text
      )}
    >
      {c.label}
    </span>
  )
}
