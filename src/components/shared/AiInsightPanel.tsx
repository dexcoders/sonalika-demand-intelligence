import { Skeleton } from '@/components/ui/skeleton'

interface Props {
  insight:   string | null
  isLoading: boolean
  screen:    string
}

export function AiInsightPanel({ insight, isLoading, screen }: Props) {
  return (
    <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mt-4 animate-fade-in">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xs bg-yellow-300 text-yellow-900 px-2 py-0.5 rounded-full font-semibold tracking-wide">
          ✨ AI Insight
        </span>
        <span className="text-xs text-yellow-700 font-medium">{screen}</span>
      </div>
      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-full bg-yellow-200" />
          <Skeleton className="h-3.5 w-5/6 bg-yellow-200" />
          <Skeleton className="h-3.5 w-2/3 bg-yellow-200" />
        </div>
      ) : (
        <p className="text-sm text-gray-700 leading-relaxed">{insight}</p>
      )}
    </div>
  )
}
