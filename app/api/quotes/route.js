import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { notifyNewQuote, notifyMailingListWelcome } from '@/lib/notify'
import { checkRateLimit } from '@/lib/ratelimit'
import { calculateTravelFee } from '@/lib/travelFee'
import { computeQuoteTax } from '@/lib/quoteTax'

// Explicit allowlist of columns accepted from client-submitted quote data
const QUOTE_COLUMNS = [
  'quote_id', 'customer_name', 'first_name', 'last_name', 'email', 'phone',
  'event_date', 'event_city', 'event_zip', 'event_address', 'guest_count',
  'package_name', 'package_price', 'meat_1', 'meat_2', 'meat_3', 'meat_4',
  'guac', 'hotdogs', 'elotes', 'esquites', 'aguas_qty', 'agua_flavors',
  'contact_time', 'contact_method', 'comments', 'mailing_list', 'preferred_time',
  'subtotal', 'tax', 'total', 'customer_id', 'payment_method',
]

const PAYMENT_METHODS = ['credit_card', 'zelle', 'venmo', 'cash', 'check']

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(request) {
  // Rate limit: 5 requests/min per IP
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  const rl = await checkRateLimit(`quotes:${ip}`, { requests: 5, window: '1 m' })
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests. Please try again in a moment.' }, { status: 429 })
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('[quotes] Missing Supabase env vars')
    return NextResponse.json({ error: 'Server misconfiguration' }, { status: 503 })
  }

  let body
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  // ── Required field check ─────────────────────────────────────────────────
  // event_city is intentionally not required — the public form no longer collects it
  // (event_zip replaces it for location purposes); the client still sends an empty string
  // since the column is NOT NULL with no default.
  const required = [
    'quote_id', 'customer_name', 'email', 'phone',
    'event_date', 'event_zip', 'event_address', 'guest_count',
    'package_name', 'package_price', 'meat_1',
    'subtotal', 'tax', 'total', 'payment_method',
  ]
  const missing = required.filter(f => body[f] === undefined || body[f] === null || body[f] === '')
  if (missing.length) {
    return NextResponse.json({ error: `Missing required fields: ${missing.join(', ')}` }, { status: 400 })
  }

  if (!PAYMENT_METHODS.includes(body.payment_method)) {
    return NextResponse.json({ error: 'Please select a valid payment method.' }, { status: 400 })
  }

  if (!/^\d{5}$/.test(String(body.event_zip))) {
    return NextResponse.json({ error: 'Please enter a valid 5-digit event ZIP code.' }, { status: 400 })
  }

  // ── Input validation ─────────────────────────────────────────────────────
  const guestCount = Number(body.guest_count)
  if (!Number.isFinite(guestCount) || guestCount < 1 || guestCount > 1000) {
    return NextResponse.json({ error: 'Guest count must be between 1 and 1000.' }, { status: 400 })
  }

  if (!EMAIL_RE.test(body.email)) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
  }

  if (body.customer_name && String(body.customer_name).length > 200) {
    return NextResponse.json({ error: 'Name is too long.' }, { status: 400 })
  }
  if (body.comments && String(body.comments).length > 2000) {
    return NextResponse.json({ error: 'Comments are too long.' }, { status: 400 })
  }
  if (body.event_address && String(body.event_address).length > 300) {
    return NextResponse.json({ error: 'Event address is too long.' }, { status: 400 })
  }

  const todayStr = new Date().toISOString().split('T')[0]
  if (!body.event_date || String(body.event_date) < todayStr) {
    return NextResponse.json({ error: 'Event date must be today or in the future.' }, { status: 400 })
  }

  // ── Server-side blocked date check ───────────────────────────────────────
  const { data: blockedCheck } = await supabaseAdmin
    .from('blocked_dates')
    .select('date')
    .eq('date', body.event_date)
    .limit(1)

  if (blockedCheck && blockedCheck.length > 0) {
    return NextResponse.json({ error: 'The selected date is no longer available. Please choose a different date.' }, { status: 409 })
  }

  // ── Inactive ingredient check ─────────────────────────────────────────────
  const proteinNames = [body.meat_1, body.meat_2, body.meat_3, body.meat_4]
    .filter(Boolean)
    .map(m => String(m).replace(/\s*\(x\d+\)$/, '').trim())

  if (proteinNames.length > 0) {
    const { data: activeProteins } = await supabaseAdmin
      .from('ingredients')
      .select('name')
      .in('name', proteinNames)
      .eq('is_active', true)
      .eq('archived', false)
      .eq('category', 'protein')

    const activeNames = new Set((activeProteins || []).map(p => p.name))
    const inactive = proteinNames.filter(n => !activeNames.has(n))
    if (inactive.length > 0) {
      return NextResponse.json({ error: `The following protein(s) are no longer available: ${inactive.join(', ')}.` }, { status: 409 })
    }
  }

  // ── Check prior mailing-list subscription (avoid duplicate welcome emails) ─
  let wasAlreadySubscribed = false
  if (body.mailing_list) {
    const { data: existingCustomer } = await supabaseAdmin
      .from('customers')
      .select('mailing_list')
      .eq('email', String(body.email).toLowerCase().trim())
      .maybeSingle()
    wasAlreadySubscribed = existingCustomer?.mailing_list === true
  }

  // ── Upsert customer (allowlisted columns only) ────────────────────────────
  let upsertedCustomer = null
  try {
    const customerPayload = {
      name:       String(body.customer_name).slice(0, 200),
      first_name: body.first_name ? String(body.first_name).slice(0, 100) : null,
      last_name:  body.last_name  ? String(body.last_name).slice(0, 100)  : null,
      email:      String(body.email).toLowerCase().trim(),
      phone:      body.phone ? String(body.phone).slice(0, 30) : null,
      ...(body.mailing_list ? { mailing_list: true } : {}),
    }
    const { data: customer } = await supabaseAdmin
      .from('customers')
      .upsert(customerPayload, { onConflict: 'email', ignoreDuplicates: false })
      .select('id, name, email')
      .single()
    if (customer?.id) body.customer_id = customer.id
    upsertedCustomer = customer
  } catch (e) {
    console.warn('[quotes] customer upsert skipped:', e.message)
  }

  // ── Travel fee: always recomputed server-side, never trust a client-submitted estimate ──
  const travelFee = await calculateTravelFee(body.event_zip)

  // ── Tax/total: also recomputed server-side from the server's own travel fee, not trusted
  // from the client. This closes the gap where a client submits before its own live travel-fee
  // preview resolves (which would otherwise silently store a fee-less total) — travel fee is
  // taxable, included in the taxable amount before tax, matching the quote-builder formula.
  const subtotalNum = Number(body.subtotal)
  const feeAmount    = travelFee.fee || 0
  const taxNum       = computeQuoteTax(subtotalNum + feeAmount)
  const totalNum     = Math.round((subtotalNum + feeAmount + taxNum) * 100) / 100

  // ── Build whitelisted quote payload ───────────────────────────────────────
  const quotePayload = {}
  for (const col of QUOTE_COLUMNS) {
    if (body[col] !== undefined) quotePayload[col] = body[col]
  }
  // Force server-controlled fields — never trust client for these
  quotePayload.status   = 'new'
  quotePayload.guest_count = guestCount
  quotePayload.subtotal    = subtotalNum
  quotePayload.tax         = taxNum
  quotePayload.total       = totalNum
  quotePayload.travel_fee_estimate     = travelFee.fee
  quotePayload.travel_fee_basis        = travelFee.basis
  quotePayload.travel_fee_miles_one_way = travelFee.milesOneWay
  quotePayload.travel_fee_zip_list_oc  = travelFee.zipListOc
  quotePayload.travel_fee_geocode_oc   = travelFee.geocodeOc
  quotePayload.travel_fee_disagreement = travelFee.disagreement

  const { data, error } = await supabaseAdmin
    .from('quotes')
    .insert([quotePayload])
    .select()
    .single()

  if (error) {
    console.error('[quotes] insert failed:', error.code, body.quote_id)
    return NextResponse.json({ error: 'Could not save your request, please try again.' }, { status: 500 })
  }

  console.log(`[quotes] created: ${data.id} ${data.quote_id}`)
  notifyNewQuote(data).catch(e => console.error('[quotes] notify failed:', e.message))
  if (body.mailing_list && upsertedCustomer && !wasAlreadySubscribed) {
    notifyMailingListWelcome(upsertedCustomer).catch(e => console.error('[quotes] welcome email failed:', e.message))
  }
  const { error: notifErr } = await supabaseAdmin.from('notifications').insert({
    type: 'new_quote',
    title: `New Quote: ${data.customer_name}`,
    body: `${data.event_date} · ${data.guest_count} guests · $${parseFloat(data.total || 0).toFixed(2)}`,
    link_tab: 'quotes',
    link_type: 'quote',
    link_id: data.id,
  })
  if (notifErr) console.error('[quotes] notification failed:', notifErr.message)

  // Zip list and Google geocode disagreed on Orange County membership — surfaced so the
  // zip list can be reviewed/refined over time (see lib/travelFee.js).
  if (travelFee.disagreement) {
    const { error: disagreementNotifErr } = await supabaseAdmin.from('notifications').insert({
      type: 'oc_zip_disagreement',
      title: `OC Zip Disagreement: ${body.event_zip}`,
      body: `Zip list said ${travelFee.zipListOc ? 'Orange County' : 'not Orange County'}, Google geocode said ${travelFee.geocodeOc ? 'Orange County' : 'not Orange County'}. Defaulted to outside-OC (mileage fee). Quote: ${data.quote_id}.`,
      link_tab: 'quotes',
      link_type: 'quote',
      link_id: data.id,
    })
    if (disagreementNotifErr) console.error('[quotes] disagreement notification failed:', disagreementNotifErr.message)
  }

  return NextResponse.json({ success: true, quote: data }, { status: 201 })
}
