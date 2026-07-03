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
    .from('quotes').select('*').order('created_at', { ascending: false })
  if (error) { console.error('[admin/quotes GET]', error); return NextResponse.json({ error: error.message }, { status: 500 }) }
  return NextResponse.json(data)
}

export async function PATCH(req) {
  if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id, ...fields } = await req.json()
  const { data, error } = await supabaseAdmin
    .from('quotes').update(fields).eq('id', id).select().single()
  if (error) { console.error('[admin/quotes PATCH]', error); return NextResponse.json({ error: error.message }, { status: 500 }) }
  return NextResponse.json(data)
}

export async function DELETE(req) {
  if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await req.json()
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })
  const { error } = await supabaseAdmin.from('quotes').delete().eq('id', id)
  if (error) { console.error('[admin/quotes DELETE]', error); return NextResponse.json({ error: error.message }, { status: 500 }) }
  return NextResponse.json({ success: true })
}
