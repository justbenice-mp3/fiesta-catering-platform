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
    .from('ingredients').select('*').order('category').order('display_order')
  if (error) { console.error('[admin/ingredients GET]', error); return NextResponse.json({ error: error.message }, { status: 500 }) }
  return NextResponse.json(data)
}

export async function PATCH(req) {
  if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id, is_active } = await req.json()
  const { data, error } = await supabaseAdmin
    .from('ingredients').update({ is_active }).eq('id', id).select().single()
  if (error) { console.error('[admin/ingredients PATCH]', error); return NextResponse.json({ error: error.message }, { status: 500 }) }
  return NextResponse.json(data)
}
