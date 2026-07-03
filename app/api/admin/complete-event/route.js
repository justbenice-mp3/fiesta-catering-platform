import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { getSquareClient } from '@/lib/square';

async function verify(req) {
  const token = req.headers.get('authorization')?.slice(7);
  if (!token) return false;
  const { data: { user } } = await supabaseAdmin.auth.getUser(token);
  return !!user;
}

export async function POST(req) {
  try {
    if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { quote_id, event_date } = await req.json();

    let quoteIds = [];
    if (quote_id) {
      quoteIds = [quote_id];
    } else if (event_date) {
      const { data } = await supabaseAdmin
        .from('quotes').select('id')
        .eq('event_date', event_date)
        .in('status', ['confirmed', 'booked', 'invoice_sent'])
        .eq('archived', false);
      quoteIds = (data || []).map(q => q.id);
    }

    if (!quoteIds.length) return NextResponse.json({ completed: 0 });

    let completed = 0;
    for (const qid of quoteIds) {
      const { data: quote } = await supabaseAdmin
        .from('quotes').select('*').eq('id', qid).single();
      if (!quote) continue;

      await supabaseAdmin.from('quotes').update({ status: 'completed' }).eq('id', qid);

      const { data: invoices } = await supabaseAdmin
        .from('invoices').select('*').eq('quote_id', qid).not('status', 'eq', 'paid');

      for (const inv of (invoices || [])) {
        await supabaseAdmin.from('invoices')
          .update({ status: 'completed', completed_at: new Date().toISOString() })
          .eq('id', inv.id);

        // Attempt Square balance resend (non-fatal)
        if (inv.square_invoice_id && parseFloat(inv.total || 0) > parseFloat(inv.amount_paid || 0)) {
          try {
            const client = await getSquareClient();
            const { result } = await client.invoicesApi.getInvoice(inv.square_invoice_id);
            const squareInv = result?.invoice;
            if (squareInv?.version != null) {
              await client.invoicesApi.publishInvoice(inv.square_invoice_id, {
                version: squareInv.version,
                idempotencyKey: `complete-${inv.id}-${Date.now()}`,
              });
            }
          } catch (e) {
            console.warn('[complete-event] Square reminder non-fatal:', e.message);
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
        title: `Event Completed: ${quote.event_date}`,
        body: `${quote.customer_name}'s event marked complete`,
        link_tab: 'calendar',
        link_type: bookingId ? 'booking' : 'quote',
        link_id: bookingId || quote.id,
      });
      if (notifErr) console.error('[complete-event] notification failed:', notifErr.message);

      completed++;
    }

    return NextResponse.json({ completed });
  } catch (err) {
    console.error('[complete-event] error:', err);
    return NextResponse.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
