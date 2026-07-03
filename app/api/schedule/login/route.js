import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import bcrypt from 'bcryptjs'
import { randomUUID } from 'crypto'
import { checkRateLimit } from '@/lib/ratelimit'

const SHIFT_SELECT = '*, bookings(id, event_date, event_time, address, status, manager_note, invoice_id, invoices(id, invoice_number, total, subtotal, tax_amount, discount_amount, line_items, comments, customers(name, email)))'

export async function POST(request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  const rl = await checkRateLimit(`login:${ip}`, { requests: 10, window: '1 m' })
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many requests. Please try again in a moment.' }, { status: 429 })
  }

  let body
  try { body = await request.json() }
  catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const { username, password } = body
  if (!username?.trim() || !password) {
    return NextResponse.json({ error: 'Username and password are required.' }, { status: 400 })
  }

  const { data: members } = await supabaseAdmin
    .from('staff_members')
    .select('id, name, password_hash, is_active')
    .eq('username', username.trim().toLowerCase())
    .limit(1)
  const member = members?.[0]

  if (!member || !member.is_active || !member.password_hash) {
    return NextResponse.json({ error: 'Invalid credentials. Please check with your manager.' }, { status: 401 })
  }
  const valid = await bcrypt.compare(password, member.password_hash)
  if (!valid) {
    return NextResponse.json({ error: 'Invalid credentials. Please check with your manager.' }, { status: 401 })
  }

  // Generate and persist a session token
  const sessionToken = randomUUID()
  await supabaseAdmin.from('staff_members').update({ session_token: sessionToken }).eq('id', member.id)

  const today = new Date().toISOString().split('T')[0]
  const { data: shifts } = await supabaseAdmin
    .from('event_staff_assignments')
    .select(SHIFT_SELECT)
    .eq('staff_member_id', member.id)
    .gte('event_date', today)
    .order('event_date')

  return NextResponse.json({
    staff: { id: member.id, name: member.name, sessionToken },
    shifts: shifts || [],
  })
}
