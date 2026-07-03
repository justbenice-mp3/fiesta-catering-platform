import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { recomputeInvoiceTotals } from '@/lib/invoicePayments';

async function verify(req) {
  const token = req.headers.get('authorization')?.slice(7);
  if (!token) return false;
  const { data: { user } } = await supabaseAdmin.auth.getUser(token);
  return !!user;
}

const METHODS = ['Cash', 'Zelle', 'Venmo', 'Check'];
const METHOD_KEY = { Cash: 'cash', Zelle: 'zelle', Venmo: 'venmo', Check: 'check' };

// Records a manual (cash/Zelle/Venmo/check) payment directly in our own invoice_payments
// ledger — the app, not Square, is the source of truth for these. Square's own card
// processing is the only thing actually flowing through Square; this never calls Square's
// API at all (an earlier attempt to push these into Square via the Payments API hit a hard
// platform limitation — Square's Invoices service owns the underlying order once an invoice
// is created from it, so the generic Payments API can't apply a payment to that order even
// with the same merchant credentials that created it; confirmed live, not assumed).
export async function POST(req) {
  try {
    if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id: invoiceId, amount, method, note, date } = await req.json();

    if (!invoiceId) return NextResponse.json({ error: 'id required' }, { status: 400 });
    const amountNum = Number(amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      return NextResponse.json({ error: 'Amount must be a positive number.' }, { status: 400 });
    }
    if (!METHODS.includes(method)) {
      return NextResponse.json({ error: `Method must be one of: ${METHODS.join(', ')}` }, { status: 400 });
    }
    if (!note || !String(note).trim()) {
      return NextResponse.json({ error: 'Note is required.' }, { status: 400 });
    }

    const { data: inv } = await supabaseAdmin
      .from('invoices').select('id, invoice_number, total').eq('id', invoiceId).single();
    if (!inv) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });

    const { data: existingPayments } = await supabaseAdmin
      .from('invoice_payments').select('amount').eq('invoice_id', invoiceId);
    const currentPaid = (existingPayments || []).reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    const invoiceTotal = parseFloat(inv.total || 0);
    const remaining     = invoiceTotal - currentPaid;

    if (amountNum > remaining + 0.005) {
      return NextResponse.json({ error: `Amount exceeds the remaining balance of $${remaining.toFixed(2)}.` }, { status: 400 });
    }

    const paidAt = date ? new Date(date + 'T12:00:00').toISOString() : new Date().toISOString();

    const { error: insertErr } = await supabaseAdmin.from('invoice_payments').insert({
      invoice_id: invoiceId,
      amount:     amountNum,
      method:     METHOD_KEY[method],
      note:       String(note).trim(),
      paid_at:    paidAt,
      source:     'manual',
    });
    if (insertErr) return NextResponse.json({ error: insertErr.message }, { status: 500 });

    const result = await recomputeInvoiceTotals(invoiceId);

    return NextResponse.json({
      success: true,
      amount: amountNum,
      method,
      amount_paid: result?.amountPaid ?? (currentPaid + amountNum),
      remaining_balance: Math.max(0, invoiceTotal - (result?.amountPaid ?? (currentPaid + amountNum))),
      fully_paid: result?.status === 'paid',
    });
  } catch (err) {
    console.error('[record-payment] unexpected error:', err?.message || err);
    return NextResponse.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
