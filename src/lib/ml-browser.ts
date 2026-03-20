// Browser-safe ML client — calls /api/ml proxy, keeping ML_SERVICE_URL server-only

export async function mlGet<T>(
  path: string,
  params?: Record<string, string | number>
): Promise<T> {
  const sp = new URLSearchParams({ _path: path })
  if (params) {
    Object.entries(params).forEach(([k, v]) => sp.set(k, String(v)))
  }
  const res = await fetch(`/api/ml?${sp.toString()}`)
  if (!res.ok) throw new Error(`ML error ${res.status}`)
  const data = await res.json()
  if (data.error) throw new Error(data.error)
  return data
}

export async function mlPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`/api/ml?_path=${encodeURIComponent(path)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`ML error ${res.status}`)
  const data = await res.json()
  if (data.error) throw new Error(data.error)
  return data
}
