import { NextResponse } from 'next/server'
import { calculateTravelFee } from '@/lib/travelFee'
import { checkRateLimit } from '@/lib/ratelimit'

// Public, read-only live-preview endpoint so the quote form can show an estimated travel
// fee as the customer types their event ZIP, before they submit. The actual quote
// submission (POST /api/quotes) independently recomputes this server-side rather than
// trusting whatever the client last previewed, so this route is purely advisory.
export async function POST(request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  const rl = await checkRateLimit(`travel-fee:${ip}`, { requests: 20, window: '1 m' })
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests. Please try again in a moment.' }, { status: 429 })
  }

  let body
  try { body = await request.json() }
  catch { return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 }) }

  if (!/^\d{5}$/.test(String(body.zip || ''))) {
    return NextResponse.json({ error: 'A valid 5-digit ZIP code is required.' }, { status: 400 })
  }

  const result = await calculateTravelFee(body.zip)
  return NextResponse.json(result)
}
