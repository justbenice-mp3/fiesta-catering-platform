import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { createClient } from '@supabase/supabase-js'

function verifyAuth(request) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return null
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { global: { headers: { Authorization: `Bearer ${token}` } } }
  )
}

// deposit_amount is nullable/optional — null means "use the $100 default", so only
// validate when a value is actually being set.
function validateDeposit(body) {
  if (body.deposit_amount === undefined || body.deposit_amount === null || body.deposit_amount === '') return null
  const deposit = Number(body.deposit_amount)
  if (!Number.isFinite(deposit)) return 'Deposit amount must be a number.'
  if (deposit < 100) return 'Deposit amount must be at least $100.'
  if (body.total !== undefined && body.total !== null && deposit >= Number(body.total)) {
    return 'Deposit amount must be less than the invoice total.'
  }
  return null
}

const PAYMENT_METHODS = ['credit_card', 'zelle', 'venmo', 'cash', 'check']

// payment_method is nullable/optional — only validate when a value is actually being set.
function validatePaymentMethod(body) {
  if (body.payment_method === undefined || body.payment_method === null || body.payment_method === '') return null
  if (!PAYMENT_METHODS.includes(body.payment_method)) return 'Invalid payment method.'
  return null
}

// Fields the client is allowed to set directly via this route. `status` and `amount_paid`
// are deliberately excluded — they must only ever change via recomputeInvoiceTotals (driven
// by the invoice_payments ledger: record-payment / sync-from-square) or the dedicated
// send-square / send-email / complete-event routes. Letting either through here would let
// any caller forge a "paid" invoice with no real payment behind it.
const ALLOWED_FIELDS = [
  'customer_id', 'quote_id', 'invoice_title', 'payment_method', 'line_items',
  'subtotal', 'discount_type', 'discount_value', 'discount_amount', 'deposit_amount',
  'tax_rate', 'tax_amount', 'total', 'due_date', 'event_date', 'event_time',
  'event_address', 'duration_minutes', 'comments', 'archived',
]

function pickAllowedFields(body) {
  const out = {}
  for (const key of ALLOWED_FIELDS) {
    if (key in body) out[key] = body[key]
  }
  return out
}

export async function GET(request) {
  const client = verifyAuth(request)
  if (!client) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: { user } } = await client.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Auto-flag past-due invoices on every load
  const today = new Date().toISOString().split('T')[0]
  const { data: overdue } = await supabaseAdmin
    .from('invoices')
    .select('id')
    .lt('due_date', today)
    .in('status', ['draft', 'sent'])
  if (overdue?.length) {
    await supabaseAdmin
      .from('invoices')
      .update({ status: 'past_due' })
      .in('id', overdue.map(i => i.id))
  }

  const { data, error } = await supabaseAdmin
    .from('invoices')
    .select('*, customers(id, name, email, phone), invoice_payments(*)')
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data || [])
}

export async function POST(request) {
  const client = verifyAuth(request)
  if (!client) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: { user } } = await client.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let body
  try { body = await request.json() }
  catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const update = pickAllowedFields(body)

  const depositErr = validateDeposit(update)
  if (depositErr) return NextResponse.json({ error: depositErr }, { status: 400 })

  const paymentMethodErr = validatePaymentMethod(update)
  if (paymentMethodErr) return NextResponse.json({ error: paymentMethodErr }, { status: 400 })

  // Generate next sequential invoice number
  const { count } = await supabaseAdmin
    .from('invoices')
    .select('*', { count: 'exact', head: true })
  const invoice_number = `FC-INV-${String((count || 0) + 1).padStart(4, '0')}`

  const { data, error } = await supabaseAdmin
    .from('invoices')
    .insert({ ...update, invoice_number })
    .select('*, customers(id, name, email, phone), invoice_payments(*)')
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data, { status: 201 })
}

export async function PATCH(request) {
  const client = verifyAuth(request)
  if (!client) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: { user } } = await client.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let body
  try { body = await request.json() }
  catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const { id } = body
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

  const update = pickAllowedFields(body)

  const depositErr = validateDeposit(update)
  if (depositErr) return NextResponse.json({ error: depositErr }, { status: 400 })

  const paymentMethodErr = validatePaymentMethod(update)
  if (paymentMethodErr) return NextResponse.json({ error: paymentMethodErr }, { status: 400 })

  const { data, error } = await supabaseAdmin
    .from('invoices')
    .update(update)
    .eq('id', id)
    .select('*, customers(id, name, email, phone), invoice_payments(*)')
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function DELETE(request) {
  const client = verifyAuth(request)
  if (!client) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: { user } } = await client.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let body
  try { body = await request.json() }
  catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const { id } = body
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

  const { error } = await supabaseAdmin.from('invoices').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
