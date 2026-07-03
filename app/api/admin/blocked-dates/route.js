import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

async function verify(req) {
  const token = req.headers.get('authorization')?.slice(7)
  if (!token) return null
  const { data: { user } } = await supabaseAdmin.auth.getUser(token)
  return user || null
}

export async function GET(req) {
  if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data, error } = await supabaseAdmin
    .from('blocked_dates').select('*').order('date')
  if (error) { console.error('[admin/blocked-dates GET]', error); return NextResponse.json({ error: error.message }, { status: 500 }) }
  return NextResponse.json(data)
}

export async function POST(req) {
  if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json()
  // Accepts { date, reason } for single or { dates: [{date, reason}] } for range
  const rows = Array.isArray(body.dates)
    ? body.dates
    : [{ date: body.date, reason: body.reason || null }]
  const { data, error } = await supabaseAdmin
    .from('blocked_dates').insert(rows).select()
  if (error) { console.error('[admin/blocked-dates POST]', error); return NextResponse.json({ error: error.message }, { status: 500 }) }
  return NextResponse.json(data)
}

export async function DELETE(req) {
  if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await req.json()
  const { error } = await supabaseAdmin.from('blocked_dates').delete().eq('id', id)
  if (error) { console.error('[admin/blocked-dates DELETE]', error); return NextResponse.json({ error: error.message }, { status: 500 }) }
  return NextResponse.json({ success: true })
}
