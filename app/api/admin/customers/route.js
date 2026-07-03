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

export async function GET(request) {
  const client = verifyAuth(request)
  if (!client) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: { user } } = await client.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabaseAdmin
    .from('customers')
    .select(`
      id, name, email, phone, created_at, mailing_list,
      quotes(id, quote_id, event_date, total, status, created_at),
      invoices(id, invoice_number, total, status, due_date, created_at)
    `)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data || [])
}

export async function PATCH(request) {
  const client = verifyAuth(request)
  if (!client) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: { user } } = await client.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => null)
  if (!body?.id) return NextResponse.json({ error: 'id required' }, { status: 400 })

  const updates = {}
  if (typeof body.mailing_list === 'boolean') updates.mailing_list = body.mailing_list
  if (!Object.keys(updates).length) return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })

  const { data, error } = await supabaseAdmin
    .from('customers')
    .update(updates)
    .eq('id', body.id)
    .select('id, name, email, phone, mailing_list')
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(request) {
  const client = verifyAuth(request)
  if (!client) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: { user } } = await client.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => null)
  if (!body?.email) return NextResponse.json({ error: 'email required' }, { status: 400 })

  const { data: existing } = await supabaseAdmin
    .from('customers')
    .select('id, name, email, phone, mailing_list')
    .ilike('email', body.email)
    .maybeSingle()

  if (existing) {
    const { data, error } = await supabaseAdmin
      .from('customers')
      .update({ mailing_list: true })
      .eq('id', existing.id)
      .select('id, name, email, phone, mailing_list')
      .single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data)
  }

  const { data, error } = await supabaseAdmin
    .from('customers')
    .insert({ email: body.email, name: body.name || body.email, mailing_list: true })
    .select('id, name, email, phone, mailing_list')
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
