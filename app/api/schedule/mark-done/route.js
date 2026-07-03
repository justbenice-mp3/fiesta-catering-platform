import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function POST(request) {
  let body
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }
  const { staffId, token, bookingId } = body
  if (!staffId || !token || !bookingId) {
    return NextResponse.json({ error: 'staffId, token, and bookingId required' }, { status: 400 })
  }

  const { data: member } = await supabaseAdmin
    .from('staff_members').select('id, session_token, is_active').eq('id', staffId).single()
  if (!member || !member.is_active || member.session_token !== token) {
    return NextResponse.json({ error: 'Invalid session' }, { status: 401 })
  }

  // Verify this staff member is assigned to the booking (by booking_id or event_date)
  const { data: booking } = await supabaseAdmin
    .from('bookings').select('id, event_date').eq('id', bookingId).single()
  if (!booking) return NextResponse.json({ error: 'Booking not found' }, { status: 404 })

  const today = new Date().toISOString().split('T')[0]
  if (booking.event_date > today) {
    return NextResponse.json({ error: 'Cannot mark future events as complete' }, { status: 400 })
  }

  const { data: assign } = await supabaseAdmin
    .from('event_staff_assignments')
    .select('id')
    .eq('staff_member_id', staffId)
    .eq('event_date', booking.event_date)
    .maybeSingle()
  if (!assign) return NextResponse.json({ error: 'Not assigned to this booking' }, { status: 403 })

  const { data, error } = await supabaseAdmin
    .from('bookings')
    .update({ status: 'completed', completed_at: new Date().toISOString() })
    .eq('id', bookingId)
    .select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
