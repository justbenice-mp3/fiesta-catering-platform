import { Resend } from 'resend'
import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

const resend = new Resend(process.env.RESEND_API_KEY)

const FROM = 'Fiesta Catering Co. <noreply@fiestacatering.example>'
const REPLY_TO = 'hello@fiestacatering.example'
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
// Hosted on Supabase public storage (not SITE_URL) — email clients need a stable, always-reachable
// absolute URL, and Vercel preview/deploy URLs aren't guaranteed reachable from every mail client.
const LOGO_IMG = `<img src="https://your-project-ref.supabase.co/storage/v1/object/public/public-assets/logo.png" alt="Fiesta Catering Co." style="height:60px;max-width:200px;object-fit:contain;display:block" />`

// Convert plain-text to basic HTML (preserves line breaks)
function textToHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .split('\n\n')
    .map(p => `<p style="margin:0 0 12px">${p.replace(/\n/g, '<br>')}</p>`)
    .join('')
}

export async function POST(request) {
  const authHeader = request.headers.get('authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { data: { user } } = await supabaseAdmin.auth.getUser(authHeader.slice(7))
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (!process.env.RESEND_API_KEY) {
    console.error('[email] RESEND_API_KEY not set')
    return NextResponse.json({ error: 'Email not configured — add RESEND_API_KEY to .env.local' }, { status: 503 })
  }

  let body
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const { type, to, bcc, subject, message, quote } = body

  if (!subject?.trim() || !message?.trim()) {
    return NextResponse.json({ error: 'Subject and message are required' }, { status: 400 })
  }

  const BASIC_PROTEINS = ['chicken', 'steak', 'steak (asada)', 'pork (al pastor)'];
  const isBasicProtein = (name) => BASIC_PROTEINS.includes((name || '').toLowerCase().replace(/\s*\(x\d+\)$/, '').trim());
  const stripQty = (name) => (name || '').replace(/\s*\(x\d+\)$/, '').trim();

  // Look up protein surcharges for individual emails with quote data
  let proteinRows = []
  if (type === 'individual' && quote?.proteins?.length) {
    const names = quote.proteins.map(stripQty).filter(Boolean)
    if (names.length) {
      const { data } = await supabaseAdmin
        .from('ingredients')
        .select('name, surcharge')
        .in('name', names)
        .eq('category', 'protein')
      proteinRows = data || []
    }
  }

  const wrapStyle = 'font-family:Arial,sans-serif;max-width:600px;width:100%;margin:0 auto;box-sizing:border-box'
  const tdStyle = 'word-break:break-word;overflow-wrap:break-word'

  // Build HTML body — include quote summary for individual emails
  let htmlBody = ''
  if (type === 'individual' && quote) {
    const proteinsHtml = quote.proteins?.length
      ? `<table style="width:100%;border-collapse:collapse;margin-top:8px;font-size:13px;table-layout:fixed">
          <tr style="background:#fef3ec"><td colspan="2" style="padding:6px 10px;font-weight:bold;color:#ea580c;font-size:11px;text-transform:uppercase;letter-spacing:.05em;${tdStyle}">Proteins</td></tr>
          ${quote.proteins.map(p => {
            const baseName = stripQty(p);
            const qty = p.match(/\(x(\d+)\)/)?.[1];
            const row = proteinRows.find(r => r.name.toLowerCase() === baseName.toLowerCase());
            const surcharge = row && !isBasicProtein(p) && row.surcharge > 0
              ? `<span style="color:#ea580c">+$${Number(row.surcharge).toFixed(2)}/guest</span>`
              : '<span style="color:#888">included</span>';
            return `<tr style="border-bottom:1px solid #fce7d2"><td style="padding:5px 10px;color:#1f140f;${tdStyle}">${baseName}${qty ? ` &times;${qty}` : ''}</td><td style="padding:5px 10px;text-align:right;${tdStyle}">${surcharge}</td></tr>`;
          }).join('')}
        </table>`
      : ''
    htmlBody = `
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4">
        <tr><td align="center" style="padding:16px 8px">
          <div style="${wrapStyle}">
            <div style="background:#ea580c;padding:16px;border-radius:8px 8px 0 0">
              ${LOGO_IMG}
              <p style="color:#fce7d2;font-size:12px;margin:8px 0 0">(555) 123-4567 &middot; hello@fiestacatering.example</p>
            </div>
            <div style="background:#fff;padding:20px 16px;border:1px solid #fce7d2;border-top:none;border-radius:0 0 8px 8px">
              <div style="${tdStyle}">${textToHtml(message)}</div>
              <hr style="border:none;border-top:1px solid #fce7d2;margin:20px 0">
              <table style="width:100%;border-collapse:collapse;font-size:13px;border:1px solid #fce7d2;border-radius:6px;overflow:hidden;table-layout:fixed">
                <tr style="background:#fef3ec"><td colspan="2" style="padding:8px 10px;font-weight:bold;color:#ea580c;font-size:11px;text-transform:uppercase;letter-spacing:.05em;${tdStyle}">Quote Summary</td></tr>
                <tr><td style="padding:5px 10px;color:#555;${tdStyle}">Reference</td><td style="padding:5px 10px;text-align:right;font-weight:bold;${tdStyle}">${quote.quote_id}</td></tr>
                <tr style="background:#fafafa"><td style="padding:5px 10px;color:#555;${tdStyle}">Event Date</td><td style="padding:5px 10px;text-align:right;${tdStyle}">${quote.event_date || '—'}</td></tr>
                <tr><td style="padding:5px 10px;color:#555;${tdStyle}">Guests</td><td style="padding:5px 10px;text-align:right;${tdStyle}">${quote.guest_count}</td></tr>
                <tr style="background:#fafafa"><td style="padding:5px 10px;color:#555;${tdStyle}">Package</td><td style="padding:5px 10px;text-align:right;${tdStyle}">${quote.package_name}</td></tr>
              </table>
              ${proteinsHtml}
              <p style="font-size:14px;font-weight:bold;color:#ea580c;text-align:right;margin:12px 0 0">Estimated Total: $${parseFloat(quote.total).toFixed(2)}</p>
              <p style="font-size:11px;color:#aaa;margin-top:4px;text-align:right">Estimate only — subject to change. Tax not included.</p>
              <p style="font-size:12px;color:#888;margin-top:24px;border-top:1px solid #fce7d2;padding-top:12px;${tdStyle}">
                Fiesta Catering Co. &middot; (555) 123-4567 &middot; hello@fiestacatering.example<br>
                Orange County, CA
              </p>
            </div>
          </div>
        </td></tr>
      </table>`
  } else {
    htmlBody = `
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4">
        <tr><td align="center" style="padding:16px 8px">
          <div style="${wrapStyle}">
            <div style="background:#ea580c;padding:16px;border-radius:8px 8px 0 0">
              ${LOGO_IMG}
              <p style="color:#fce7d2;font-size:12px;margin:8px 0 0">(555) 123-4567 &middot; hello@fiestacatering.example</p>
            </div>
            <div style="background:#fff;padding:20px 16px;border:1px solid #fce7d2;border-top:none;border-radius:0 0 8px 8px">
              <div style="${tdStyle}">${textToHtml(message)}</div>
              <p style="font-size:12px;color:#888;margin-top:24px;border-top:1px solid #fce7d2;padding-top:12px;${tdStyle}">
                Fiesta Catering Co. &middot; (555) 123-4567 &middot; hello@fiestacatering.example<br>
                Orange County, CA
              </p>
            </div>
          </div>
        </td></tr>
      </table>`
  }

  const emailOptions = {
    from: FROM,
    reply_to: REPLY_TO,
    subject: subject.trim(),
    html: htmlBody,
  }

  if (type === 'individual') {
    if (!to) return NextResponse.json({ error: 'Missing "to" for individual email' }, { status: 400 })
    emailOptions.to = [to]
  } else if (type === 'broadcast') {
    if (!bcc?.length) return NextResponse.json({ error: 'No recipients for broadcast' }, { status: 400 })
    // Send to ourselves, BCC all customers so they cannot see each other
    emailOptions.to = [REPLY_TO]
    emailOptions.bcc = bcc
  } else {
    return NextResponse.json({ error: 'type must be "individual" or "broadcast"' }, { status: 400 })
  }

  console.log(`[email] Sending ${type} — subject: "${subject}" — recipients: ${type === 'broadcast' ? bcc.length : 1}`)

  const { data, error } = await resend.emails.send(emailOptions)

  if (error) {
    console.error('[email] Resend error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ success: true, id: data?.id })
}
