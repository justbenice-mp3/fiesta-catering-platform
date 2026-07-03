import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { getSquareClient } from '@/lib/square';

export async function GET(req) {
  try {
    // Fail closed: a missing CRON_SECRET must never be treated as "no check required."
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const today = new Date().toISOString().split('T')[0];

    const { data: quotes } = await supabaseAdmin
      .from('quotes').select('id, customer_name, event_date')
      .lt('event_date', today)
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
                idempotencyKey: `cron-complete-${inv.id}-${today}`,
              });
            }
          } catch (e) {
            console.warn('[cron/event-completion] Square non-fatal:', e.message);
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
        title: `Event Auto-Completed: ${quote.event_date}`,
        body: `${quote.customer_name}'s past event marked complete by daily cron`,
        link_tab: 'calendar',
        link_type: bookingId ? 'booking' : 'quote',
        link_id: bookingId || quote.id,
      });
      if (notifErr) console.error('[cron/event-completion] notification failed:', notifErr.message);

      completed++;
    }

    return NextResponse.json({ ok: true, completed });
  } catch (err) {
    console.error('[cron/event-completion] error:', err);
    return NextResponse.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
