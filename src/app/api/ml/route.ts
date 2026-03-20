import { NextRequest, NextResponse } from 'next/server'

const BASE = process.env.ML_SERVICE_URL || 'http://localhost:8000'

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const path = searchParams.get('_path') || ''
  const params = new URLSearchParams(searchParams)
  params.delete('_path')

  const qs = params.toString()
  const url = `${BASE}${path}${qs ? '?' + qs : ''}`

  try {
    const res = await fetch(url, { next: { revalidate: 300 } })
    if (!res.ok) {
      const text = await res.text()
      return NextResponse.json({ error: text }, { status: res.status })
    }
    const data = await res.json()
    return NextResponse.json(data)
  } catch {
    return NextResponse.json(
      { error: 'ML service unavailable' },
      { status: 503 }
    )
  }
}

export async function POST(req: NextRequest) {
  const path = req.nextUrl.searchParams.get('_path') || ''
  const body = await req.json()
  const url = `${BASE}${path}`

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    })
    if (!res.ok) {
      const text = await res.text()
      return NextResponse.json({ error: text }, { status: res.status })
    }
    const data = await res.json()
    return NextResponse.json(data)
  } catch {
    return NextResponse.json(
      { error: 'ML service unavailable' },
      { status: 503 }
    )
  }
}
