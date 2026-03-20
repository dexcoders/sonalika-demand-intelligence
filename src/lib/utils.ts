import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

// shadcn utility — do not remove
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// ── Formatters ────────────────────────────────────────────────────────────────

// Format units — show in thousands for large numbers
export function fmtUnits(n: number): string {
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`
  return n.toLocaleString('en-IN')
}

// Format ₹ Crores
export function fmtCr(n: number): string {
  return `₹${n.toFixed(2)} Cr`
}

// Format % with sign
export function fmtPct(n: number, decimals = 1): string {
  const sign = n > 0 ? '+' : ''
  return `${sign}${n.toFixed(decimals)}%`
}

// Format month label for charts e.g. "Sep 25"
export function fmtMonth(ds: string): string {
  const d = new Date(ds)
  return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
}

// Health status color
export function statusColor(status: string): string {
  const map: Record<string, string> = {
    overstock:  'text-red-600',
    understock: 'text-amber-600',
    healthy:    'text-green-600',
    overbuild:  'text-red-600',
    underbuild: 'text-amber-600',
    on_track:   'text-green-600',
  }
  return map[status] ?? 'text-gray-600'
}

// Health status label
export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    overstock:  'Overstock',
    understock: 'Understock',
    healthy:    'Healthy',
    overbuild:  'Overbuild',
    underbuild: 'Underbuild',
    on_track:   'On Track',
  }
  return map[status] ?? status
}

// Month name
export function monthName(m: number): string {
  return ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
               'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m]
}
