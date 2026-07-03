import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

async function validateSession(staffId, token) {
  const { data: member } = await supabaseAdmin
    .from('staff_members').select('id, session_token, is_active').eq('id', staffId).single()
  return member && member.is_active && member.session_token === token
}

export async function POST(request) {
  let body
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }
  const { staffId, token, action } = body
  if (!staffId || !token) return NextResponse.json({ error: 'staffId and token required' }, { status: 400 })
  if (!await validateSession(staffId, token)) {
    return NextResponse.json({ error: 'Invalid session' }, { status: 401 })
  }

  if (action === 'mark_read') {
    await supabaseAdmin.from('staff_notifications')
      .update({ read: true }).eq('staff_member_id', staffId).eq('read', false)
    return NextResponse.json({ success: true })
  }

  const { data } = await supabaseAdmin.from('staff_notifications')
    .select('*').eq('staff_member_id', staffId)
    .order('created_at', { ascending: false }).limit(20)
  return NextResponse.json(data || [])
}
