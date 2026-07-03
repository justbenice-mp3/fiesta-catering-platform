import { NextResponse } from 'next/server';

// Retired. Superseded by the polling sync (app/api/admin/invoices/sync-from-square/route.js),
// which reads real Square tenders into the invoice_payments ledger — the actual source of
// truth for payment state. This webhook used to write amount_paid/status directly onto
// invoices, bypassing that ledger entirely, and delivery proved unreliable besides. Left in
// place (rather than deleted) so Square's webhook subscription gets a clear "stop sending"
// signal instead of a 404, and so the route can't accidentally start processing again.
export async function POST() {
  return NextResponse.json(
    { error: 'Gone — this webhook is retired. Payment state now syncs via polling (sync-from-square).' },
    { status: 410 }
  );
}
