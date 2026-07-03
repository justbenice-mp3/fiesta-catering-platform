import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { getSquareClient, getSquareLocationId, resolveSquareEnv, squareCall, squareErrorDetail } from '@/lib/square';

async function verify(req) {
  const token = req.headers.get('authorization')?.slice(7);
  if (!token) return false;
  const { data: { user } } = await supabaseAdmin.auth.getUser(token);
  return !!user;
}

function parseMeta(json) {
  try { return json ? JSON.parse(json) : null; } catch { return null; }
}

export async function POST(req) {
  try {
    if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const env      = await resolveSquareEnv();
    const isProd   = env === 'production';
    const tokenVar = isProd ? 'SQUARE_ACCESS_TOKEN' : 'SQUARE_ACCESS_TOKEN_SAND';
    const locVar   = isProd ? 'SQUARE_LOCATION_ID'  : 'SQUARE_LOCATION_ID_SAND';
    const missing  = [tokenVar, locVar].filter(v => !process.env[v]);
    if (missing.length) {
      return NextResponse.json({ error: `Missing env vars: ${missing.join(', ')}` }, { status: 503 });
    }

    const { id: invoiceId } = await req.json();
    if (!invoiceId) return NextResponse.json({ error: 'id required' }, { status: 400 });

    const { data: inv } = await supabaseAdmin
      .from('invoices')
      .select('*, customers(id, name, email, phone, first_name, last_name, square_customer_id)')
      .eq('id', invoiceId)
      .single();

    if (!inv) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
    if (!inv.customers?.email) return NextResponse.json({ error: 'Customer email required to send via Square' }, { status: 400 });
    // payment_method is nullable (older invoices predate it) — null/credit_card both go
    // through Square exactly as before. Anything else means the customer chose a non-card
    // method and should go through send-email instead.
    if (inv.payment_method && inv.payment_method !== 'credit_card') {
      return NextResponse.json({
        error: `This invoice is set to ${inv.payment_method} — use the email send instead of Square.`,
      }, { status: 400 });
    }

    const { data: settingsRows } = await supabaseAdmin
      .from('app_settings').select('value').eq('key', 'deposit_balance_disclaimer').maybeSingle();
    const depositDisclaimer = settingsRows?.value
      || '$100.00 Deposit is required to secure any service or rental date. The remaining balance is due on the day of the event, when the crew finishes serving or before if necessary.';

    const [{ data: ings }, { data: pkgs }] = await Promise.all([
      supabaseAdmin.from('ingredients').select('name, square_catalog_id').not('square_catalog_id', 'is', null),
      supabaseAdmin.from('square_packages').select('name, square_catalog_id').not('square_catalog_id', 'is', null),
    ]);

    const catalogLookup = {};
    for (const row of [...(ings || []), ...(pkgs || [])]) {
      const meta = parseMeta(row.square_catalog_id);
      if (meta?.v) catalogLookup[row.name.toLowerCase()] = meta.v;
    }

    if (Object.keys(catalogLookup).length === 0) {
      return NextResponse.json({
        error: 'Menu has not been synced to Square yet. Go to Menu and click "Sync Menu to Square" before sending invoices.',
      }, { status: 503 });
    }

    const client     = await getSquareClient();
    const locationId = await getSquareLocationId();

    // Log available location IDs so we can verify the env var matches the account
    try {
      const locsResp = await client.locationsApi.listLocations();
      const locs = locsResp.result?.locations || [];
      console.log('[send-square] available locations:', locs.map(l => `${l.id} (${l.name}, ${l.status})`).join(' | '));
      console.log('[send-square] using locationId:', locationId);
      const match = locs.some(l => l.id === locationId);
      if (!match) console.warn('[send-square] WARNING: locationId not found in account locations — this causes 403');
    } catch (e) {
      console.warn('[send-square] could not list locations:', e.message);
    }

    // ── Resolve Square customer ID ────────────────────────────────────────────
    const cust = inv.customers;
    let squareCustomerId = cust.square_customer_id || null;

    if (!squareCustomerId) {
      let searchResp;
      try {
        searchResp = await client.customersApi.searchCustomers({
          query: { filter: { emailAddress: { exact: cust.email } } },
        });
      } catch (err) {
        console.error('[send-square] searchCustomers failed:', squareErrorDetail(err));
        searchResp = { result: {} };
      }
      if (searchResp.result?.customers?.length) {
        squareCustomerId = searchResp.result.customers[0].id;
      } else {
        const givenName  = cust.first_name || cust.name?.split(' ')[0] || '';
        const familyName = cust.last_name  || cust.name?.split(' ').slice(1).join(' ') || '';
        try {
          const createResp = await client.customersApi.createCustomer({
            idempotencyKey: randomUUID(),
            givenName:    givenName  || undefined,
            familyName:   familyName || undefined,
            emailAddress: cust.email,
            phoneNumber:  cust.phone || undefined,
          });
          squareCustomerId = createResp.result.customer?.id || null;
        } catch (err) {
          console.error('[send-square] createCustomer failed:', squareErrorDetail(err));
        }
      }
      if (squareCustomerId) {
        await supabaseAdmin.from('customers')
          .update({ square_customer_id: squareCustomerId }).eq('id', cust.id);
      }
    }

    const lineItems = (inv.line_items || []).map(item => {
      const varId = catalogLookup[String(item.description || '').toLowerCase()];
      const base  = {
        quantity: String(item.qty || 1),
        basePriceMoney: {
          amount: BigInt(Math.round((parseFloat(item.unit_price) || 0) * 100)),
          currency: 'USD',
        },
      };
      return varId ? { ...base, catalogObjectId: varId } : { ...base, name: String(item.description) };
    });

    const discounts = [];
    if (parseFloat(inv.discount_amount || 0) > 0) {
      discounts.push({
        name: inv.discount_type === 'percent' ? `Discount (${inv.discount_value}%)` : 'Discount',
        amountMoney: {
          amount: BigInt(Math.round(parseFloat(inv.discount_amount) * 100)),
          currency: 'USD',
        },
        scope: 'ORDER',
      });
    }

    const taxes = [];
    if (parseFloat(inv.tax_rate || 0) > 0) {
      taxes.push({
        name: `Tax (${inv.tax_rate}%)`,
        percentage: String(inv.tax_rate),
        scope: 'ORDER',
        calculationPhase: 'SUBTOTAL_PHASE',
        inclusionType: 'ADDITIVE',
      });
    }

    const orderResp = await squareCall('createOrder', () => client.ordersApi.createOrder({
      order: {
        locationId,
        lineItems,
        discounts: discounts.length ? discounts : undefined,
        taxes: taxes.length ? taxes : undefined,
      },
      idempotencyKey: randomUUID(),
    }));

    const orderId   = orderResp.result.order.id;
    const today     = new Date().toISOString().split('T')[0];
    const tomorrow  = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    const rawBalance = inv.event_date || inv.due_date || today;
    // Square rejects invoices where deposit and balance share the same due date
    const balanceDue = rawBalance <= today ? tomorrow : rawBalance;

    // When customerId is present Square derives name/email from the customer record
    // and rejects givenName/familyName/emailAddress — only send the id.
    const primaryRecipient = squareCustomerId
      ? { customerId: squareCustomerId }
      : { emailAddress: cust.email };

    // Square rejects a deposit that doesn't leave a positive balance (errors seen:
    // "deposit amount must be less than the invoice balance" / "balance amount must be
    // greater than $0.01"), so the deposit only applies when the order total actually
    // exceeds it — otherwise the full amount is requested as a single balance.
    // deposit_amount is nullable (older invoices predate this field) — null means the
    // original fixed $100 default, unchanged from before this field existed.
    const orderTotalCents = Number(orderResp.result.order.totalMoney?.amount || 0);
    const depositDollars  = inv.deposit_amount != null ? parseFloat(inv.deposit_amount) : 100;
    const DEPOSIT_CENTS   = Math.round(depositDollars * 100);
    const canTakeDeposit  = DEPOSIT_CENTS > 0 && orderTotalCents > DEPOSIT_CENTS;

    const invoiceResp = await squareCall('createInvoice', () => client.invoicesApi.createInvoice({
      invoice: {
        locationId,
        orderId,
        primaryRecipient,
        paymentRequests: canTakeDeposit
          ? [
              {
                requestType: 'DEPOSIT',
                dueDate: today,
                fixedAmountRequestedMoney: { amount: BigInt(DEPOSIT_CENTS), currency: 'USD' },
                tippingEnabled: false,
              },
              {
                requestType: 'BALANCE',
                dueDate: balanceDue,
                tippingEnabled: false,
              },
            ]
          : [
              {
                requestType: 'BALANCE',
                dueDate: balanceDue,
                tippingEnabled: false,
              },
            ],
        deliveryMethod: 'EMAIL',
        title: `Invoice ${inv.invoice_number}`,
        // Deposit/balance disclaimer must appear on every invoice regardless of payment
        // method — Square has no separate disclaimer field, so it's appended to the
        // description (the closest "message" field Square's invoice supports), alongside
        // any existing comments rather than replacing them.
        description: [inv.comments, depositDisclaimer].filter(Boolean).join('\n\n') || undefined,
        acceptedPaymentMethods: {
          card:            true,
          squareGiftCard:  false,
          bankAccount:     false,
          buyNowPayLater:  false,
          cashAppPay:      true,
        },
      },
      idempotencyKey: randomUUID(),
    }));

    const squareInvoice   = invoiceResp.result.invoice;
    const squareInvoiceId = squareInvoice.id;
    const version         = squareInvoice.version;

    const pubResp = await squareCall('publishInvoice', () => client.invoicesApi.publishInvoice(squareInvoiceId, {
      version,
      idempotencyKey: randomUUID(),
    }));

    const publicUrl = pubResp.result.invoice.publicUrl || null;

    const { data: updated } = await supabaseAdmin
      .from('invoices')
      .update({ square_invoice_id: squareInvoiceId, square_payment_url: publicUrl, status: 'sent' })
      .eq('id', invoiceId)
      .select('*, customers(id, name, email, phone)')
      .single();

    // Update linked quote to invoice_sent
    if (inv.quote_id) {
      const { error: qErr } = await supabaseAdmin.from('quotes')
        .update({ status: 'invoice_sent' }).eq('id', inv.quote_id);
      if (qErr) console.error('[send-square] quote status update failed:', qErr.message);
    }

    // Insert notification
    const { error: nErr } = await supabaseAdmin.from('notifications').insert({
      type: 'invoice_sent',
      title: `Invoice Sent: ${updated?.invoice_number || inv.invoice_number}`,
      body: `${inv.customers?.name} — $${parseFloat(inv.total || 0).toFixed(2)}`,
      link_tab: 'invoices',
      link_type: 'invoice',
      link_id: inv.id,
    });
    if (nErr) console.error('[send-square] notification insert failed:', nErr.message);

    return NextResponse.json(updated);
  } catch (err) {
    console.error('[send-square] unexpected error:', err?.failed_step ? `(${err.failed_step})` : '', err?.message || err);
    return NextResponse.json({
      error: err?.message || 'Internal server error',
      square_errors: err?.square_errors || undefined,
      failed_step: err?.failed_step || undefined,
    }, { status: 500 });
  }
}
