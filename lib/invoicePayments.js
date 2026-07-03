import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { notifyPaymentReceived, notifyInvoicePaid } from '@/lib/notify';

// The invoice_payments ledger is the source of truth for what's been paid. This recomputes
// invoices.amount_paid/status from the ledger sum after any mutation (manual insert or a
// Square-sync upsert) — every existing list/badge/PDF that reads invoices.amount_paid
// directly keeps working unchanged, it's just always kept in sync with the ledger now
// instead of being written independently.
//
// Side effects (quote status sync, payment notifications) only fire on an actual status
// transition compared to the invoice's state before this call, so calling this repeatedly
// for an invoice that hasn't changed is a safe no-op beyond the read + (possible) single
// write of amount_paid.
export async function recomputeInvoiceTotals(invoiceId) {
  const { data: inv } = await supabaseAdmin
    .from('invoices')
    .select('*, customers(id, name, email, phone)')
    .eq('id', invoiceId)
    .single();
  if (!inv) return null;

  const { data: payments } = await supabaseAdmin
    .from('invoice_payments')
    .select('amount')
    .eq('invoice_id', invoiceId);

  const amountPaid    = (payments || []).reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
  const previousStatus = inv.status;
  const previousPaid   = parseFloat(inv.amount_paid || 0);
  const invoiceTotal    = parseFloat(inv.total || 0);
  const fullyPaid        = amountPaid >= invoiceTotal && invoiceTotal > 0;

  const amountChanged = Math.abs(amountPaid - previousPaid) > 0.001;

  const updates = { amount_paid: amountPaid };
  let newStatus = previousStatus;

  if (fullyPaid && previousStatus !== 'paid') {
    newStatus = 'paid';
    updates.status = 'paid';
  } else if (!fullyPaid && amountPaid > 0 && !['confirmed', 'paid', 'completed'].includes(previousStatus)) {
    newStatus = 'confirmed';
    updates.status = 'confirmed';
  }

  const statusChanged = newStatus !== previousStatus;

  if (!amountChanged && !statusChanged) {
    return { invoice: inv, amountPaid, status: previousStatus, changed: false };
  }

  await supabaseAdmin.from('invoices').update(updates).eq('id', invoiceId);

  if (statusChanged && newStatus === 'confirmed') {
    if (inv.quote_id) {
      const { error: quoteErr } = await supabaseAdmin.from('quotes')
        .update({ status: 'confirmed' }).eq('id', inv.quote_id);
      if (quoteErr) console.error('[recomputeInvoiceTotals] quote status update failed:', quoteErr.message);
    }
    const { error: notifDepositErr } = await supabaseAdmin.from('notifications').insert({
      type: 'deposit_paid',
      title: `Deposit Received: ${inv.invoice_number}`,
      body: `$${amountPaid.toFixed(2)} from ${inv.customers?.name || 'customer'}`,
      link_tab: 'invoices',
      link_type: 'invoice',
      link_id: inv.id,
    });
    if (notifDepositErr) console.error('[recomputeInvoiceTotals] deposit notification failed:', notifDepositErr.message);
  }

  if (amountChanged) {
    await notifyPaymentReceived(inv, Math.round(amountPaid * 100));
  }

  if (statusChanged && newStatus === 'paid') {
    await notifyInvoicePaid({ ...inv, amount_paid: amountPaid });
    const { error: notifPaidErr } = await supabaseAdmin.from('notifications').insert({
      type: 'invoice_paid',
      title: `Invoice Fully Paid: ${inv.invoice_number}`,
      body: `$${invoiceTotal.toFixed(2)} from ${inv.customers?.name || 'customer'}`,
      link_tab: 'invoices',
      link_type: 'invoice',
      link_id: inv.id,
    });
    if (notifPaidErr) console.error('[recomputeInvoiceTotals] paid notification failed:', notifPaidErr.message);
  }

  return { invoice: inv, amountPaid, status: newStatus, changed: true };
}
