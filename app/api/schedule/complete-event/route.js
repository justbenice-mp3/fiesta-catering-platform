import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { getSquareClient } from '@/lib/square';

export async function POST(req) {
  try {
    const { staffId, token, event_date } = await req.json();
    if (!staffId || !token || !event_date) {
      return NextResponse.json({ error: 'staffId, token, and event_date required' }, { status: 400 });
    }

    const today = new Date().toISOString().split('T')[0];
    if (event_date > today) {
      return NextResponse.json({ error: 'Cannot mark future events as complete' }, { status: 400 });
    }

    const { data: member } = await supabaseAdmin
      .from('staff_members').select('id, name, session_token, is_active').eq('id', staffId).single();
    if (!member || !member.is_active || member.session_token !== token) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    const { data: assignment } = await supabaseAdmin
      .from('event_staff_assignments').select('id')
      .eq('staff_member_id', member.id).eq('event_date', event_date).maybeSingle();
    if (!assignment) {
      return NextResponse.json({ error: 'No assignment found for this event' }, { status: 403 });
    }

    const { data: quotes } = await supabaseAdmin
      .from('quotes').select('id, customer_name')
      .eq('event_date', event_date)
      .in('status', ['confirmed', 'booked', 'invoice_sent'])
      .eq('archived', false);

    let completed = 0;
    for (const quote of (quotes || [])) {
      await supabaseAdmin.from('quotes').update({ status: 'completed' }).eq('id', quote.id);

      const { data: invoices } = await supabaseAdmin
        .from('invoices').select('*').eq('quote_id', quote.id).not('status', 'eq', 'paid');

      for (const inv of (invoices || [])) {
        await supabaseAdmin.from('invoices')
          .update({ status: 'completed', completed_at: new Date().toISOString() })
          .eq('id', inv.id);

        if (inv.square_invoice_id && parseFloat(inv.total || 0) > parseFloat(inv.amount_paid || 0)) {
          try {
            const client = await getSquareClient();
            const { result } = await client.invoicesApi.getInvoice(inv.square_invoice_id);
            const squareInv = result?.invoice;
            if (squareInv?.version != null) {
              await client.invoicesApi.publishInvoice(inv.square_invoice_id, {
                version: squareInv.version,
                idempotencyKey: `sched-complete-${inv.id}-${Date.now()}`,
              });
            }
          } catch (e) {
            console.warn('[schedule/complete-event] Square non-fatal:', e.message);
          }
        }
      }

      let bookingId = null;
      if (invoices && invoices.length) {
        const { data: bk } = await supabaseAdmin
          .from('bookings').select('id').eq('invoice_id', invoices[0].id).maybeSingle();
        bookingId = bk?.id || null;
      }

      const { error: notifErr } = await supabaseAdmin.from('notifications').insert({
        type: 'event_completed',
        title: `Event Completed: ${event_date}`,
        body: `${quote.customer_name}'s event marked complete by ${member.name}`,
        link_tab: 'calendar',
        link_type: bookingId ? 'booking' : 'quote',
        link_id: bookingId || quote.id,
      });
      if (notifErr) console.error('[schedule/complete-event] notification failed:', notifErr.message);

      completed++;
    }

    return NextResponse.json({ completed });
  } catch (err) {
    console.error('[schedule/complete-event] error:', err);
    return NextResponse.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
