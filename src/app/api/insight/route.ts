import { NextRequest, NextResponse } from 'next/server'

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'

const SYSTEM_PROMPT = `You are a supply chain advisor for an Indian tractor manufacturer.
You are given structured data from a demand forecasting model.
Write a concise 2-3 sentence insight a planning manager can act on immediately.
Rules:
- Be specific with numbers from the data provided
- Do not explain how the model works
- Do not hedge or use "might" / "could" — be direct
- Focus on the single most actionable finding
- End with a concrete recommendation
Respond in plain English only. No markdown, no bullet points.`

const SCREEN_CONTEXT: Record<string, string> = {
  'command-center':      'Overall situation summary and top priority action',
  'demand-intelligence': 'Why the AI forecast differs from naive and what it means for planning',
  'production-planning': 'Top 2 production plan adjustments needed and the ₹ impact',
  'inventory-health':    'Most urgent rebalancing action and working capital at stake',
  'scenario-planner':    'What this scenario means for the business and how to respond',
}

export async function POST(req: NextRequest) {
  try {
    const { screen, context } = await req.json()

    const screenHint = SCREEN_CONTEXT[screen] ?? 'General planning insight'
    const prompt = `Screen: ${screen} (${screenHint})\n\nData:\n${JSON.stringify(context, null, 2)}`

    const res = await fetch(`${GEMINI_URL}?key=${process.env.GEMINI_API_KEY}`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          { role: 'user',  parts: [{ text: SYSTEM_PROMPT }] },
          { role: 'model', parts: [{ text: 'Understood. I will give direct, data-specific insights.' }] },
          { role: 'user',  parts: [{ text: prompt }] },
        ],
        generationConfig: {
          maxOutputTokens: 600,
          temperature:     0.25,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    })

    const data = await res.json()
    const text =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ?? 'Insight unavailable.'

    return NextResponse.json({ insight: text })
  } catch (err) {
    console.error('Gemini error:', err)
    return NextResponse.json(
      { insight: 'AI insight temporarily unavailable.' },
      { status: 200 }
    )
  }
}
