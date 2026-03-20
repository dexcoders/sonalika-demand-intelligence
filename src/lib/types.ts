// ── ML Service response types ─────────────────────────────────────────────

export interface ForecastPoint {
  ds: string
  units_ai: number
  units_lower: number
  units_upper: number
  units_naive: number
}

export interface HistoricalPoint {
  ds: string
  units_sold: number
}

export interface ForecastResponse {
  region: string
  model: string
  forecast: ForecastPoint[]
  historical: HistoricalPoint[]
  signal_contributions: {
    monsoon_index: number
    msp_wheat: number
    diesel_price: number
    industry_sales: number
  }
  model_accuracy: {
    mae: number
    mape: number
  }
}

export interface InventoryHealth {
  region: string
  model: string
  available: number
  optimal: number
  ratio: number
  status: 'overstock' | 'understock' | 'healthy'
  deviation_pct: number
  days_of_cover: number | null
  risk_cr: number
  price_l: number
}

export interface Recommendation {
  action: string
  from_region: string
  to_region: string
  model: string
  units: number
  saving_cr: number
  priority: 'high' | 'medium'
  rationale: string
}

export interface InventorySummary {
  health_score: number
  total_risk_cr: number
  total_saving_cr: number
  overstock_count: number
  understock_count: number
  healthy_count: number
  action_count: number
}

export interface InventoryResponse {
  summary: InventorySummary
  health: InventoryHealth[]
  recommendations: Recommendation[]
}

export interface ScenarioRequest {
  region: string
  model: string
  horizon_months?: number
  monsoon_index?: number
  msp_change_pct?: number
  diesel_change_pct?: number
  market_growth_pct?: number
}

export interface ScenarioAggregateResponse {
  baseline_total: number
  scenario_total: number
  delta_units: number
  delta_pct: number
  financial_cr: number
  top_region: string
  top_region_delta: number
  top_model: string
  top_model_delta: number
  region_impacts: Record<string, number>
  model_impacts: Record<string, number>
  overrides_applied: Record<string, number>
}

export interface MarketSignal {
  year: number
  month: number
  monsoon_index: number
  msp_wheat: number
  msp_paddy: number
  diesel_price: number
  industry_sales: number
  ds?: string
}
