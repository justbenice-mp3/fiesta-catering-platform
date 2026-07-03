import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { notifyInvoiceEmail } from '@/lib/notify';

async function verify(req) {
  const token = req.headers.get('authorization')?.slice(7);
  if (!token) return false;
  const { data: { user } } = await supabaseAdmin.auth.getUser(token);
  return !!user;
}

// Fallbacks mirror the seeded app_settings values exactly, in case a row is ever missing —
// same defensive pattern as app/page.js's DEFAULT_DEPOSIT_DISCLAIMER.
const DEFAULTS = {
  deposit_balance_disclaimer: '$100.00 Deposit is required to secure any service or rental date. The remaining balance is due on the day of the event, when the crew finishes serving or before if necessary.',
  zelle_contact:    '555-123-4567 (Fiesta Catering Co. LLC)',
  venmo_handle:     '@fiestacatering (Alex Sample)',
  check_payable_to: 'Fiesta Catering Co. LLC',
};

function buildInstructions(method, settings) {
  switch (method) {
    case 'zelle':  return `Send via Zelle to ${settings.zelle_contact}.`;
    case 'venmo':  return `Send via Venmo to ${settings.venmo_handle}.`;
    case 'check':  return `Make checks payable to ${settings.check_payable_to}.`;
    case 'cash':   return 'Pay cash on the day of the event.';
    default:       return '';
  }
}

// Email-only equivalent of send-square, used for every payment method EXCEPT credit card —
// Square is only used for the card path (see send-square route). No Square invoice/order is
// created here at all; this just sends a branded email and records the invoice as sent so it
// shows in the admin list and the payment ledger (the owner records the actual Zelle/cash/etc.
// payment manually later via the existing Record Payment button).
export async function POST(req) {
  try {
    if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id: invoiceId } = await req.json();
    if (!invoiceId) return NextResponse.json({ error: 'id required' }, { status: 400 });

    const { data: inv } = await supabaseAdmin
      .from('invoices')
      .select('*, customers(id, name, email, phone, first_name, last_name)')
      .eq('id', invoiceId)
      .single();

    if (!inv) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });

    const NON_CARD_METHODS = ['zelle', 'venmo', 'cash', 'check'];
    if (!NON_CARD_METHODS.includes(inv.payment_method)) {
      return NextResponse.json({
        error: inv.payment_method === 'credit_card'
          ? 'This invoice is set to Credit Card — use "Send via Square" instead.'
          : 'This invoice has no payment method set. Choose a payment method before sending.',
      }, { status: 400 });
    }

    if (!inv.customers?.email) {
      return NextResponse.json({ error: 'Customer email required to send the invoice.' }, { status: 400 });
    }

    const { data: settingsRows } = await supabaseAdmin
      .from('app_settings').select('key, value')
      .in('key', ['deposit_balance_disclaimer', 'zelle_contact', 'venmo_handle', 'check_payable_to']);
    const settings = { ...DEFAULTS };
    for (const row of (settingsRows || [])) {
      if (row.value) settings[row.key] = row.value;
    }

    const instructions = buildInstructions(inv.payment_method, settings);

    const result = await notifyInvoiceEmail(inv, {
      method:       inv.payment_method,
      instructions,
      disclaimer:   settings.deposit_balance_disclaimer,
    });

    if (!result.sent) {
      return NextResponse.json({ error: `Failed to send invoice email: ${result.reason || 'unknown error'}` }, { status: 502 });
    }

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from('invoices')
      .update({ status: 'sent' })
      .eq('id', invoiceId)
      .select('*, customers(id, name, email, phone), invoice_payments(*)')
      .single();
    if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 });

    if (inv.quote_id) {
      const { error: qErr } = await supabaseAdmin.from('quotes')
        .update({ status: 'invoice_sent' }).eq('id', inv.quote_id);
      if (qErr) console.error('[send-email] quote status update failed:', qErr.message);
    }

    const { error: nErr } = await supabaseAdmin.from('notifications').insert({
      type: 'invoice_sent',
      title: `Invoice Sent: ${updated.invoice_number}`,
      body: `${inv.customers?.name} — $${parseFloat(inv.total || 0).toFixed(2)} via ${inv.payment_method}`,
      link_tab: 'invoices',
      link_type: 'invoice',
      link_id: inv.id,
    });
    if (nErr) console.error('[send-email] notification insert failed:', nErr.message);

    return NextResponse.json(updated);
  } catch (err) {
    console.error('[send-email] unexpected error:', err?.message || err);
    return NextResponse.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
