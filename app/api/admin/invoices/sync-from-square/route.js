import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { getSquareClient, squareCall, squareErrorDetail } from '@/lib/square';
import { recomputeInvoiceTotals } from '@/lib/invoicePayments';

async function verify(req) {
  const token = req.headers.get('authorization')?.slice(7);
  if (!token) return false;
  const { data: { user } } = await supabaseAdmin.auth.getUser(token);
  return !!user;
}

// Pull-based replacement for the Square webhook (delivery proved unreliable). For each
// invoice, reads the real individual card payments (tenders) from the invoice's underlying
// Square order and upserts them into the invoice_payments ledger — the app, not Square, is
// the source of truth for what's been paid. invoices.amount_paid/status are then derived
// from the ledger via recomputeInvoiceTotals. Never pushes/re-sends anything to Square.
//
// Idempotent: each Square tender is upserted on its stable square_payment_id (unique index),
// so re-running this never creates duplicate ledger rows for the same card payment.
export async function POST(req) {
  try {
    if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    if (!process.env.SQUARE_ACCESS_TOKEN) {
      return NextResponse.json({ error: 'Missing env var: SQUARE_ACCESS_TOKEN' }, { status: 503 });
    }

    const { data: invoices, error: fetchErr } = await supabaseAdmin
      .from('invoices')
      .select('id, invoice_number, total, amount_paid, created_at, square_invoice_id')
      .not('square_invoice_id', 'is', null);

    if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    if (!invoices?.length) return NextResponse.json({ checked: 0, updated: 0 });

    const client = await getSquareClient();

    let checked = 0;
    let updated = 0;
    const errors = [];

    for (const inv of invoices) {
      checked++;
      try {
        const getResp = await squareCall(`getInvoice(${inv.invoice_number})`, () => client.invoicesApi.getInvoice(inv.square_invoice_id));
        const squareInvoice = getResp.result.invoice;
        const orderId = squareInvoice.orderId;

        let tenders = [];
        if (orderId) {
          const orderResp = await squareCall(`retrieveOrder(${inv.invoice_number})`, () => client.ordersApi.retrieveOrder(orderId));
          tenders = orderResp.result.order?.tenders || [];
        }

        let wroteLedgerRow = false;

        for (const tender of tenders) {
          const squarePaymentId = tender.paymentId || tender.id;
          const amountDollars   = Number(tender.amountMoney?.amount || 0) / 100;
          if (!squarePaymentId || amountDollars <= 0) continue;

          const { error: upsertErr } = await supabaseAdmin
            .from('invoice_payments')
            .upsert({
              invoice_id:        inv.id,
              amount:            amountDollars,
              method:            'card_square',
              note:              tender.note || null,
              paid_at:           tender.createdAt || new Date().toISOString(),
              source:            'square_sync',
              square_payment_id: squarePaymentId,
            }, { onConflict: 'square_payment_id' });

          if (upsertErr) {
            console.error(`[sync-from-square] ${inv.invoice_number}: failed to upsert payment ${squarePaymentId}:`, upsertErr.message);
            errors.push({ invoice_number: inv.invoice_number, error: upsertErr.message });
          } else {
            wroteLedgerRow = true;
          }
        }

        // Real tender data just arrived for this invoice — supersede and remove any
        // earlier synthetic backfill row (e.g. from a run where Square's order data was
        // briefly unavailable) so it doesn't double-count alongside the real rows.
        if (wroteLedgerRow) {
          const { error: cleanupErr } = await supabaseAdmin
            .from('invoice_payments')
            .delete()
            .eq('invoice_id', inv.id)
            .eq('source', 'square_sync')
            .is('square_payment_id', null);
          if (cleanupErr) console.error(`[sync-from-square] ${inv.invoice_number}: backfill cleanup failed:`, cleanupErr.message);
        }

        // Fallback for invoices paid before this ledger existed: if Square shows no
        // tenders (e.g. invoice predates this sync logic, or order data unavailable) but
        // our DB still carries a legacy amount_paid from the old direct-write sync, and
        // there's no ledger row for this invoice yet at all, backfill one synthetic row
        // so the ledger isn't empty. Real per-payment data from Square is always
        // preferred when available — this only fires when none exists.
        if (!wroteLedgerRow && parseFloat(inv.amount_paid || 0) > 0) {
          const { data: existingRows } = await supabaseAdmin
            .from('invoice_payments').select('id').eq('invoice_id', inv.id).limit(1);
          if (!existingRows?.length) {
            const { error: backfillErr } = await supabaseAdmin.from('invoice_payments').insert({
              invoice_id: inv.id,
              amount:     parseFloat(inv.amount_paid),
              method:     'card_square',
              note:       'Backfilled from legacy amount_paid (predates payment ledger)',
              paid_at:    inv.created_at,
              source:     'square_sync',
            });
            if (backfillErr) console.error(`[sync-from-square] ${inv.invoice_number}: backfill failed:`, backfillErr.message);
          }
        }

        const result = await recomputeInvoiceTotals(inv.id);
        if (result?.changed) {
          updated++;
          console.log(`[sync-from-square] ${inv.invoice_number}: amount_paid -> ${result.amountPaid}, status -> ${result.status}`);
        }
      } catch (err) {
        console.error(`[sync-from-square] ${inv.invoice_number}: ${squareErrorDetail(err)}`);
        errors.push({ invoice_number: inv.invoice_number, error: squareErrorDetail(err) });
      }
    }

    return NextResponse.json({ checked, updated, errors: errors.length ? errors : undefined });
  } catch (err) {
    console.error('[sync-from-square] unexpected error:', err?.message || err);
    return NextResponse.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
