import type {
  ForecastResponse,
  InventoryResponse,
  ScenarioRequest,
  ScenarioAggregateResponse,
  MarketSignal,
  HistoricalPoint,
} from './types'

const ML_BASE =
  process.env.ML_SERVICE_URL ||
  process.env.NEXT_PUBLIC_ML_SERVICE_URL ||
  'http://localhost:8000'

async function mlFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${ML_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    // Cache for 5 minutes on static screens, no cache on scenario
    next: options?.method === 'POST' ? { revalidate: 0 } : { revalidate: 300 },
  } as RequestInit & { next?: { revalidate: number } })

  if (!res.ok) {
    const error = await res.text()
    throw new Error(`ML service error ${res.status}: ${error}`)
  }
  return res.json()
}

export const mlClient = {
  // Health
  health: () =>
    mlFetch<{ status: string; models_loaded: number }>('/health'),

  // Forecast
  forecast: (region: string, model: string, horizon = 6) =>
    mlFetch<ForecastResponse>(
      `/forecast?region=${encodeURIComponent(region)}&model=${encodeURIComponent(model)}&horizon_months=${horizon}`
    ),

  forecastAllRegions: (model: string, horizon = 6) =>
    mlFetch<{ results: ForecastResponse[] }>(
      `/forecast/all-regions?model=${encodeURIComponent(model)}&horizon_months=${horizon}`
    ),

  forecastAllModels: (region: string, horizon = 6) =>
    mlFetch<{ results: ForecastResponse[] }>(
      `/forecast/all-models?region=${encodeURIComponent(region)}&horizon_months=${horizon}`
    ),

  // Inventory
  inventory: (horizon = 6) =>
    mlFetch<InventoryResponse>(`/inventory?horizon_months=${horizon}`),

  // Scenario
  scenario: (req: ScenarioRequest) =>
    mlFetch<ScenarioAggregateResponse>('/scenario/aggregate', {
      method: 'POST',
      body: JSON.stringify(req),
    }),

  // Market signals
  marketSignals: () =>
    mlFetch<{ signals: MarketSignal[] }>('/market-signals'),

  // Historical
  historical: (region: string, model: string) =>
    mlFetch<{ historical: HistoricalPoint[] }>(
      `/historical?region=${encodeURIComponent(region)}&model=${encodeURIComponent(model)}`
    ),
}
