import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

const SHIFT_SELECT = '*, bookings(id, event_date, event_time, duration_minutes, address, status, manager_note, invoice_id, invoices(id, invoice_number, total, subtotal, tax_amount, discount_amount, line_items, comments, customers(name, email, phone)))'

export async function POST(request) {
  let body
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }
  const { staffId, token } = body
  if (!staffId || !token) return NextResponse.json({ error: 'staffId and token required' }, { status: 400 })

  const { data: member } = await supabaseAdmin
    .from('staff_members').select('id, name, session_token, is_active').eq('id', staffId).single()

  if (!member || !member.is_active || member.session_token !== token) {
    return NextResponse.json({ error: 'Invalid session' }, { status: 401 })
  }

  const today = new Date().toISOString().split('T')[0]
  const { data: shifts } = await supabaseAdmin
    .from('event_staff_assignments')
    .select(SHIFT_SELECT)
    .eq('staff_member_id', member.id)
    .gte('event_date', today)
    .order('event_date')

  const result = shifts || []

  // Fallback: for any shift where booking_id is set but the join returned null,
  // fetch the booking directly (handles legacy rows where the FK join failed)
  const needsFallback = result.filter(s => s.booking_id && !s.bookings)
  if (needsFallback.length > 0) {
    const ids = needsFallback.map(s => s.booking_id)
    const { data: fallbackBookings } = await supabaseAdmin
      .from('bookings')
      .select('id, event_date, event_time, duration_minutes, address, status, manager_note, invoice_id, invoices(id, invoice_number, total, subtotal, tax_amount, discount_amount, line_items, comments, customers(name, email, phone))')
      .in('id', ids)
    if (fallbackBookings) {
      const byId = Object.fromEntries(fallbackBookings.map(b => [b.id, b]))
      for (const shift of result) {
        if (shift.booking_id && !shift.bookings && byId[shift.booking_id]) {
          shift.bookings = byId[shift.booking_id]
        }
      }
    }
  }

  return NextResponse.json({ staff: { id: member.id, name: member.name }, shifts: result })
}
