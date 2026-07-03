import { Resend } from 'resend';
import { unsubscribeUrl, quoteUrl } from './unsubscribe';

const OWNER_EMAIL = 'hello@fiestacatering.example';
const FROM  = 'Fiesta Catering Co. <noreply@fiestacatering.example>';
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
// Hosted on Supabase public storage (not SITE_URL) — email clients need a stable, always-reachable
// absolute URL, and Vercel preview/deploy URLs aren't guaranteed reachable from every mail client.
const LOGO_IMG = `<img src="https://your-project-ref.supabase.co/storage/v1/object/public/public-assets/logo.png" alt="Fiesta Catering Co." style="height:60px;max-width:200px;object-fit:contain;display:block" />`;

function getResend() {
  return new Resend(process.env.RESEND_API_KEY);
}

function buildQuoteHtml(quote, isCustomer) {
  const meats = [quote.meat_1, quote.meat_2, quote.meat_3, quote.meat_4]
    .filter(m => m && m !== 'None');

  const addOns = [];
  if (quote.guac)     addOns.push('Guacamole (+$2/guest)');
  if (quote.hotdogs)  addOns.push('LA Street Dogs (+$8/guest)');
  if (quote.elotes)   addOns.push('Elotes (+$5/guest)');
  if (quote.esquites) addOns.push('Esquites (+$6/guest)');

  const row = (label, value) =>
    `<tr>
      <td style="padding:7px 12px;color:#888;font-size:14px;white-space:nowrap;vertical-align:top">${label}</td>
      <td style="padding:7px 12px;font-size:14px;color:#1f140f;vertical-align:top">${value}</td>
    </tr>`;

  const divider = `<tr><td colspan="2" style="padding:0"><div style="height:1px;background:#fce7d2;margin:4px 0"></div></td></tr>`;

  const greeting = isCustomer
    ? `<p style="font-size:15px;color:#1f140f;margin:0 0 20px">Hi <strong>${quote.first_name || quote.customer_name}</strong>,<br><br>
       Thank you for your quote request! Here's a summary of your event details. We'll follow up within 24 hours to confirm availability and answer any questions.</p>`
    : `<p style="font-size:15px;color:#1f140f;margin:0 0 20px">A new quote request was just submitted. Here are the details:</p>`;

  const disclaimer = isCustomer
    ? `<div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:12px 16px;margin-top:20px">
        <p style="font-size:12px;color:#9a3412;margin:0">
          <strong>Please note:</strong> This is an <em>estimate only</em>. Final pricing will be confirmed during follow-up.
          Pricing is subject to change until a deposit is received and the date is officially booked.
        </p>
      </div>`
    : '';

  return `
<!DOCTYPE html>
<html>
<head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif">
  <div style="max-width:600px;margin:32px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.07)">

    <!-- Header -->
    <div style="background:#ea580c;padding:24px 32px">
      ${LOGO_IMG}
      <p style="margin:8px 0 0;font-size:13px;color:#ffedd5">${isCustomer ? 'Quote Confirmation' : 'New Quote Request'}</p>
    </div>

    <!-- Body -->
    <div style="padding:28px 32px">
      ${greeting}

      <!-- Customer Info -->
      <div style="margin-bottom:20px">
        <p style="font-size:11px;font-weight:700;color:#ea580c;text-transform:uppercase;letter-spacing:1px;margin:0 0 8px">Customer</p>
        <table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;background:#fafafa;border-radius:8px;overflow:hidden">
          ${row('Name',  `<strong>${quote.customer_name}</strong>`)}
          ${divider}
          ${row('Email', quote.email)}
          ${divider}
          ${row('Phone', quote.phone)}
        </table>
      </div>

      <!-- Event Details -->
      <div style="margin-bottom:20px">
        <p style="font-size:11px;font-weight:700;color:#ea580c;text-transform:uppercase;letter-spacing:1px;margin:0 0 8px">Event Details</p>
        <table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;background:#fafafa;border-radius:8px;overflow:hidden">
          ${row('Event Date', `<strong>${quote.event_date}</strong>`)}
          ${divider}
          ${quote.event_zip ? row('Event ZIP', quote.event_zip) + divider : quote.event_city ? row('City', quote.event_city) + divider : ''}
          ${row('Guests',     `${quote.guest_count} people`)}
          ${divider}
          ${row('Package',    `${quote.package_name} — $${parseFloat(quote.package_price).toFixed(2)}/guest`)}
        </table>
      </div>

      <!-- Menu Selections -->
      <div style="margin-bottom:20px">
        <p style="font-size:11px;font-weight:700;color:#ea580c;text-transform:uppercase;letter-spacing:1px;margin:0 0 8px">Menu Selections</p>
        <table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;background:#fafafa;border-radius:8px;overflow:hidden">
          ${row('Proteins', meats.length ? meats.join('<br>') : '—')}
          ${addOns.length ? divider + row('Add-Ons', addOns.join('<br>')) : ''}
          ${quote.aguas_qty > 0 ? divider + row('Aguas Frescas', `${quote.aguas_qty} jug${quote.aguas_qty !== 1 ? 's' : ''}${quote.agua_flavors ? ` — ${quote.agua_flavors}` : ''}`) : ''}
          ${quote.comments ? divider + row('Comments', quote.comments) : ''}
        </table>
      </div>

      <!-- Pricing -->
      <div style="margin-bottom:20px">
        <p style="font-size:11px;font-weight:700;color:#ea580c;text-transform:uppercase;letter-spacing:1px;margin:0 0 8px">Estimated Pricing</p>
        <table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;background:#fafafa;border-radius:8px;overflow:hidden">
          ${row('Subtotal', `$${parseFloat(quote.subtotal).toFixed(2)}`)}
          ${divider}
          ${row('Est. Tax (7.75%)', `$${parseFloat(quote.tax).toFixed(2)}`)}
          <tr>
            <td style="padding:10px 12px;font-size:15px;font-weight:700;color:#ea580c">Est. Total</td>
            <td style="padding:10px 12px;font-size:15px;font-weight:700;color:#ea580c">$${parseFloat(quote.total).toFixed(2)}</td>
          </tr>
        </table>
      </div>

      <!-- Quote ID -->
      <p style="font-size:12px;color:#aaa;margin:0">
        Quote reference: <span style="font-family:monospace;color:#666">${quote.quote_id}</span>
      </p>

      ${disclaimer}
    </div>

    <!-- Footer -->
    <div style="background:#f9fafb;border-top:1px solid #fce7d2;padding:20px 32px;text-align:center">
      <p style="margin:0;font-size:13px;color:#888">
        <strong style="color:#ea580c">Fiesta Catering Co.</strong><br>
        (555) 123-4567 · hello@fiestacatering.example · fiestacatering.example<br>
        Orange County, CA
      </p>
    </div>
  </div>
</body>
</html>`;
}

export async function notifyNewQuote(quote) {
  if (!process.env.RESEND_API_KEY) return;
  const resend = getResend();

  const sends = [
    // Owner's admin alert
    resend.emails.send({
      from:     FROM,
      to:       [OWNER_EMAIL],
      subject:  `New Quote: ${quote.customer_name} — ${quote.event_date}`,
      html:     buildQuoteHtml(quote, false),
    }),
  ];

  // Customer confirmation (only if email present)
  if (quote.email) {
    sends.push(
      resend.emails.send({
        from:     FROM,
        reply_to: OWNER_EMAIL,
        to:       [quote.email],
        subject:  `Your Fiesta Catering Co. Quote — ${quote.event_date}`,
        html:     buildQuoteHtml(quote, true),
      })
    );
  }

  try {
    await Promise.all(sends);
  } catch (e) {
    console.error('[notify] notifyNewQuote failed:', e.message);
  }
}

function buildWelcomeHtml(customerName, customerId) {
  const unsubLink = unsubscribeUrl(customerId);
  return `
<!DOCTYPE html>
<html>
<head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif">
  <div style="max-width:600px;margin:32px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.07)">
    <div style="background:#ea580c;padding:24px 32px">
      ${LOGO_IMG}
      <p style="margin:8px 0 0;font-size:13px;color:#ffedd5">You're Subscribed!</p>
    </div>
    <div style="padding:28px 32px">
      <p style="font-size:15px;color:#1f140f;margin:0 0 16px">Hi <strong>${customerName || 'there'}</strong>,</p>
      <p style="font-size:15px;color:#1f140f;margin:0 0 16px">
        Thanks for joining the Fiesta Catering Co. mailing list! We'll send you news, seasonal specials,
        and occasional offers — never more than you want.
      </p>
      <p style="font-size:13px;color:#888;margin:0 0 20px">
        Changed your mind? You can unsubscribe anytime using the link below.
      </p>
      <a href="${quoteUrl()}" style="display:inline-block;background:#ea580c;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:12px 24px;border-radius:8px">Get a Quote Now</a>
    </div>
    <div style="background:#f9fafb;border-top:1px solid #fce7d2;padding:20px 32px;text-align:center">
      <p style="margin:0 0 8px;font-size:13px;color:#888">
        <strong style="color:#ea580c">Fiesta Catering Co.</strong><br>
        (555) 123-4567 · hello@fiestacatering.example · fiestacatering.example<br>
        Orange County, CA
      </p>
      <p style="margin:0;font-size:11px;color:#aaa">
        <a href="${unsubLink}" style="color:#aaa;text-decoration:underline">Unsubscribe</a>
      </p>
    </div>
  </div>
</body>
</html>`;
}

export async function notifyMailingListWelcome(customer) {
  if (!process.env.RESEND_API_KEY || !customer?.email || !customer?.id) return;
  try {
    await getResend().emails.send({
      from:     FROM,
      reply_to: OWNER_EMAIL,
      to:       [customer.email],
      subject:  "You're subscribed to Fiesta Catering Co.",
      html:     buildWelcomeHtml(customer.name, customer.id),
    });
  } catch (e) {
    console.error('[notify] notifyMailingListWelcome failed:', e.message);
  }
}

export async function notifyPaymentReceived(invoice, amountPaidCents) {
  if (!process.env.RESEND_API_KEY) return;
  try {
    const paid = (amountPaidCents / 100).toFixed(2);
    await getResend().emails.send({
      from: FROM,
      to: [OWNER_EMAIL],
      subject: `Payment Received: ${invoice.invoice_number} — $${paid}`,
      html: `
        <div style="font-family:sans-serif;max-width:600px">
          <p style="color:#ea580c;font-weight:bold;font-size:18px">Payment Received</p>
          <table cellpadding="6" style="font-size:14px">
            <tr><td style="color:#888">Invoice</td><td style="font-family:monospace">${invoice.invoice_number}</td></tr>
            <tr><td style="color:#888">Customer</td><td>${invoice.customers?.name || '—'}</td></tr>
            <tr><td style="color:#888">Amount Paid</td><td><strong>$${paid}</strong></td></tr>
            <tr><td style="color:#888">Invoice Total</td><td>$${parseFloat(invoice.total || 0).toFixed(2)}</td></tr>
          </table>
        </div>`,
    });
  } catch (e) {
    console.error('[notify] notifyPaymentReceived failed:', e.message);
  }
}

const PAYMENT_METHOD_LABEL = { zelle: 'Zelle', venmo: 'Venmo', cash: 'Cash', check: 'Check', credit_card: 'Credit Card' };

// Without an explicit charset, some mail clients guess the body's encoding instead of
// reading it as UTF-8 — that's what turns an em dash or emoji in a note into garbled
// characters (e.g. "ÿý"). escapeHtml then keeps any user-typed text (names, descriptions,
// comments) from breaking the markup itself (a bare "&" or "<" in a note, for example).
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Centered version of the shared logo for the invoice header specifically — the shared
// LOGO_IMG is display:block (left-aligned in the other emails); omitting that here lets the
// table-cell's align="center" actually center it, which is the one layout reliably
// supported across Outlook/Gmail/Apple Mail for centering an image in HTML email.
const INVOICE_LOGO_IMG = `<img src="https://your-project-ref.supabase.co/storage/v1/object/public/public-assets/logo.png" alt="Fiesta Catering Co." style="height:56px;max-width:180px;object-fit:contain;border:0" />`;

// Mirrors the PDF invoice generator's layout 1:1 (see downloadPDF in InvoicesTab.js):
// header -> invoice meta -> bill to -> line items -> totals -> notes, then the
// deposit/balance + payment-instructions sections the PDF doesn't have. Built with
// percentage-width, table-layout:fixed tables (not flexbox/grid — unsupported in email
// clients) so the 4-column line-items table holds its shape on a phone screen instead of
// overflowing.
function buildInvoiceEmailHtml(invoice, { methodLabel, instructions, disclaimer }) {
  const row = (label, value) =>
    `<tr>
      <td style="padding:6px 0;color:#888888;font-size:13px;white-space:nowrap;vertical-align:top;width:40%">${label}</td>
      <td style="padding:6px 0;font-size:13px;color:#1f140f;vertical-align:top">${value}</td>
    </tr>`;
  const divider = `<tr><td colspan="2" style="padding:0"><div style="height:1px;background:#dcdcdc;margin:2px 0"></div></td></tr>`;

  // Same column proportions on every row (header + data) so nothing drifts out of
  // alignment at narrow widths; description gets the most room since it's the one column
  // with unpredictable length, the other three are short numbers.
  const lineItemRows = (invoice.line_items || []).map((item, idx) => {
    const lineTotal = (parseFloat(item.qty || 0) * parseFloat(item.unit_price || 0)).toFixed(2);
    return `<tr style="background:${idx % 2 === 1 ? '#f9f9f9' : '#ffffff'}">
      <td style="padding:6px 4px;font-size:11px;color:#3c3c3c;word-break:break-word">${escapeHtml(item.description) || '&mdash;'}</td>
      <td style="padding:6px 4px;font-size:11px;color:#3c3c3c;text-align:right">${escapeHtml(item.qty ?? 1)}</td>
      <td style="padding:6px 4px;font-size:11px;color:#3c3c3c;text-align:right">$${parseFloat(item.unit_price || 0).toFixed(2)}</td>
      <td style="padding:6px 4px;font-size:11px;color:#3c3c3c;text-align:right">$${lineTotal}</td>
    </tr>`;
  }).join('');

  const invoiceTotal     = parseFloat(invoice.total || 0);
  const depositDollars   = invoice.deposit_amount != null ? parseFloat(invoice.deposit_amount) : 100;
  const hasDeposit       = invoiceTotal > depositDollars && depositDollars > 0;
  const amountPaid       = parseFloat(invoice.amount_paid || 0);
  const remainingBalance = Math.max(0, invoiceTotal - amountPaid);

  const sectionLabel = (text) =>
    `<p style="font-size:10px;font-weight:700;color:#a0a0a0;text-transform:uppercase;letter-spacing:1px;margin:0 0 6px">${text}</p>`;

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <style>
    @media only screen and (max-width:480px) {
      .invoice-wrap   { width:100% !important; border-radius:0 !important; }
      .invoice-pad    { padding-left:16px !important; padding-right:16px !important; }
      .invoice-header { padding:20px 16px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Helvetica,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5">
    <tr>
      <td align="center" style="padding:20px 8px">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" class="invoice-wrap" style="width:600px;max-width:600px;background:#ffffff;border-radius:10px;overflow:hidden">

          <!-- Header: orange band, white text, centered logo -->
          <tr>
            <td align="center" class="invoice-header" style="background:#ea580c;padding:28px 32px">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr><td align="center">${INVOICE_LOGO_IMG}</td></tr>
                <tr><td align="center" style="padding-top:10px;font-size:18px;font-weight:700;color:#ffffff">FIESTA CATERING CO.</td></tr>
                <tr><td align="center" style="padding-top:4px;font-size:12px;color:#ffedd5">Anaheim, CA 92805 &middot; (555) 123-4567 &middot; hello@fiestacatering.example</td></tr>
              </table>
            </td>
          </tr>

          <!-- Body: black on white, mirrors the PDF -->
          <tr>
            <td class="invoice-pad" style="padding:28px 32px">

              <p style="font-size:14px;color:#1f140f;margin:0 0 22px">
                Hi <strong>${escapeHtml(invoice.customers?.first_name || invoice.customers?.name || 'there')}</strong>, please find your invoice for your upcoming event below.
              </p>

              <!-- Invoice meta -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:18px">
                <tr>
                  <td style="font-size:24px;font-weight:700;color:#1f140f">INVOICE</td>
                  <td style="text-align:right;font-size:12px;color:#6e6e6e">
                    <div>#${escapeHtml(invoice.invoice_number)}</div>
                    ${invoice.due_date   ? `<div>Due: ${escapeHtml(invoice.due_date)}</div>`     : ''}
                    ${invoice.event_date ? `<div>Event: ${escapeHtml(invoice.event_date)}</div>` : ''}
                  </td>
                </tr>
              </table>
              <div style="height:1px;background:#fce7d2;margin:0 0 18px"></div>

              <!-- Bill To -->
              <div style="margin-bottom:18px">
                ${sectionLabel('Bill To')}
                <p style="font-size:14px;font-weight:700;color:#1f140f;margin:0 0 2px">${escapeHtml(invoice.customers?.name) || '&mdash;'}</p>
                ${invoice.customers?.email ? `<p style="font-size:12px;color:#646464;margin:0 0 2px">${escapeHtml(invoice.customers.email)}</p>` : ''}
                ${invoice.customers?.phone ? `<p style="font-size:12px;color:#646464;margin:0">${escapeHtml(invoice.customers.phone)}</p>` : ''}
                ${invoice.event_address ? `<p style="font-size:12px;color:#646464;margin:6px 0 0">${escapeHtml(invoice.event_address)}</p>` : ''}
              </div>

              <!-- Line Items — percentage widths + table-layout:fixed so this holds its
                   shape on a phone instead of overflowing -->
              <div style="margin-bottom:18px">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;table-layout:fixed">
                  <tr style="background:#fce7d2">
                    <td width="40%" style="padding:6px 4px;font-size:10px;font-weight:700;color:#1f140f;text-transform:uppercase">Description</td>
                    <td width="15%" style="padding:6px 4px;font-size:10px;font-weight:700;color:#1f140f;text-transform:uppercase;text-align:right">Qty</td>
                    <td width="20%" style="padding:6px 4px;font-size:10px;font-weight:700;color:#1f140f;text-transform:uppercase;text-align:right">Price</td>
                    <td width="25%" style="padding:6px 4px;font-size:10px;font-weight:700;color:#1f140f;text-transform:uppercase;text-align:right">Total</td>
                  </tr>
                  ${lineItemRows}
                </table>
              </div>

              <!-- Totals -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:18px">
                <tr>
                  <td style="padding:3px 0;font-size:12px;color:#646464">Subtotal</td>
                  <td style="padding:3px 0;font-size:12px;color:#646464;text-align:right">$${parseFloat(invoice.subtotal || 0).toFixed(2)}</td>
                </tr>
                ${parseFloat(invoice.discount_amount || 0) > 0 ? `<tr>
                  <td style="padding:3px 0;font-size:12px;color:#646464">Discount${invoice.discount_type === 'percent' ? ` (${escapeHtml(invoice.discount_value)}%)` : ''}</td>
                  <td style="padding:3px 0;font-size:12px;color:#646464;text-align:right">-$${parseFloat(invoice.discount_amount).toFixed(2)}</td>
                </tr>` : ''}
                <tr>
                  <td style="padding:3px 0 8px;font-size:12px;color:#646464">Tax (${escapeHtml(invoice.tax_rate)}%)</td>
                  <td style="padding:3px 0 8px;font-size:12px;color:#646464;text-align:right">$${parseFloat(invoice.tax_amount || 0).toFixed(2)}</td>
                </tr>
                <tr><td colspan="2" style="border-top:1px solid #dcdcdc;padding:0"></td></tr>
                <tr>
                  <td style="padding:8px 0 0;font-size:15px;font-weight:700;color:#ea580c">Total Due</td>
                  <td style="padding:8px 0 0;font-size:15px;font-weight:700;color:#ea580c;text-align:right">$${invoiceTotal.toFixed(2)}</td>
                </tr>
              </table>

              ${invoice.comments ? `
              <div style="margin-bottom:18px">
                ${sectionLabel('Notes')}
                <p style="font-size:12px;color:#3c3c3c;margin:0;white-space:pre-wrap">${escapeHtml(invoice.comments)}</p>
              </div>` : ''}

              <!-- Deposit / Balance -->
              <div style="margin-bottom:18px">
                ${sectionLabel('Deposit &amp; Balance')}
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  ${hasDeposit ? row('Deposit Amount', `$${depositDollars.toFixed(2)}`) + divider : ''}
                  ${row('Remaining Balance', `<strong>$${remainingBalance.toFixed(2)}</strong>`)}
                </table>
              </div>

              <!-- Disclaimer -->
              <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:12px 16px;margin-bottom:18px">
                <p style="font-size:12px;color:#9a3412;margin:0">${escapeHtml(disclaimer)}</p>
              </div>

              <!-- Payment Instructions -->
              <div style="background:#fafafa;border:1px solid #e5e5e5;border-radius:8px;padding:16px 18px">
                ${sectionLabel(`Payment Instructions &mdash; ${escapeHtml(methodLabel)}`)}
                <p style="font-size:13px;color:#1f140f;margin:0 0 10px">${escapeHtml(instructions)}</p>
                <p style="font-size:12px;color:#9a3412;margin:0">
                  Please include your invoice number <strong style="font-family:monospace">${escapeHtml(invoice.invoice_number)}</strong> in your payment note.
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="background:#f9fafb;border-top:1px solid #fce7d2;padding:18px 32px">
              <p style="margin:0;font-size:12px;color:#aaaaaa">
                Thank you for choosing Fiesta Catering Co.!<br>
                (555) 123-4567 &middot; hello@fiestacatering.example &middot; fiestacatering.example
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// Sent for non-card invoices (Zelle/Venmo/Cash/Check) — Square is only used for the
// credit-card path (see send-square route); this is the email-only equivalent, with the
// same deposit/balance disclaimer required on every invoice regardless of payment method.
export async function notifyInvoiceEmail(invoice, { method, instructions, disclaimer }) {
  if (!process.env.RESEND_API_KEY) return { sent: false, reason: 'RESEND_API_KEY not set' };
  if (!invoice.customers?.email) return { sent: false, reason: 'Customer has no email' };
  const methodLabel = PAYMENT_METHOD_LABEL[method] || method;
  try {
    await getResend().emails.send({
      from:     FROM,
      reply_to: OWNER_EMAIL,
      to:       [invoice.customers.email],
      subject:  `Your Fiesta Catering Co. Invoice ${invoice.invoice_number}`,
      html:     buildInvoiceEmailHtml(invoice, { methodLabel, instructions, disclaimer }),
    });
    return { sent: true };
  } catch (e) {
    console.error('[notify] notifyInvoiceEmail failed:', e.message);
    return { sent: false, reason: e.message };
  }
}

export async function notifyInvoicePaid(invoice) {
  if (!process.env.RESEND_API_KEY) return;
  try {
    await getResend().emails.send({
      from: FROM,
      to: [OWNER_EMAIL],
      subject: `Invoice Fully Paid: ${invoice.invoice_number}`,
      html: `
        <div style="font-family:sans-serif;max-width:600px">
          <p style="color:#16a34a;font-weight:bold;font-size:18px">Invoice Fully Paid ✓</p>
          <table cellpadding="6" style="font-size:14px">
            <tr><td style="color:#888">Invoice</td><td style="font-family:monospace">${invoice.invoice_number}</td></tr>
            <tr><td style="color:#888">Customer</td><td>${invoice.customers?.name || '—'}</td></tr>
            <tr><td style="color:#888">Total</td><td><strong>$${parseFloat(invoice.total || 0).toFixed(2)}</strong></td></tr>
            <tr><td style="color:#888">Event Date</td><td>${invoice.event_date || '—'}</td></tr>
          </table>
        </div>`,
    });
  } catch (e) {
    console.error('[notify] notifyInvoicePaid failed:', e.message);
  }
}
