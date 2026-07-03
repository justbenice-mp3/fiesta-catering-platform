import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { Resend } from 'resend';
import { NextResponse } from 'next/server';
import { unsubscribeUrl, quoteUrl } from '@/lib/unsubscribe';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
// Hosted on Supabase public storage (not SITE_URL) — email clients need a stable, always-reachable
// absolute URL, and Vercel preview/deploy URLs aren't guaranteed reachable from every mail client.
const LOGO_IMG = `<img src="https://your-project-ref.supabase.co/storage/v1/object/public/public-assets/logo.png" alt="Fiesta Catering Co." style="height:60px;max-width:200px;object-fit:contain;display:block" />`;

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = 'Fiesta Catering Co. <noreply@fiestacatering.example>';
const BATCH_SIZE = 40;

function textToHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .split('\n\n')
    .map(p => `<p style="margin:0 0 12px">${p.replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export async function POST(request) {
  const authHeader = request.headers.get('Authorization');
  const token = authHeader?.replace('Bearer ', '');
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const { subject, mode, message, imageUrl, altText } = body;
  if (!subject?.trim()) return NextResponse.json({ error: 'Subject required' }, { status: 400 });
  if (mode === 'message' && !message?.trim()) return NextResponse.json({ error: 'Message required' }, { status: 400 });
  if (mode === 'image' && !imageUrl) return NextResponse.json({ error: 'Image URL required' }, { status: 400 });

  const { data: rows, error: dbError } = await supabaseAdmin
    .from('customers')
    .select('id, email')
    .eq('mailing_list', true)
    .not('email', 'is', null);

  if (dbError) return NextResponse.json({ error: dbError.message }, { status: 500 });

  const seen = new Set();
  const recipients = [];
  for (const r of rows || []) {
    const email = r.email?.toLowerCase().trim();
    if (!email || seen.has(email)) continue;
    seen.add(email);
    recipients.push({ id: r.id, email });
  }
  if (recipients.length === 0) return NextResponse.json({ count: 0 });

  const wrapStyle = 'font-family:Arial,sans-serif;max-width:600px;width:100%;margin:0 auto;box-sizing:border-box';
  const contentHtml = mode === 'image'
    ? `<img src="${imageUrl}" alt="${(altText || '').replace(/"/g, '&quot;')}" style="width:100%;display:block" />`
    : `<div style="word-break:break-word;overflow-wrap:break-word">${textToHtml(message)}</div>`;

  const buildHtml = (customerId) => `
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4">
      <tr><td align="center" style="padding:16px 8px">
        <div style="${wrapStyle}">
          <div style="background:#ea580c;padding:16px;border-radius:8px 8px 0 0">
            ${LOGO_IMG}
            <p style="color:#fce7d2;font-size:12px;margin:8px 0 0">(555) 123-4567 &middot; hello@fiestacatering.example</p>
          </div>
          <div style="background:#fff;padding:20px 16px;border:1px solid #fce7d2;border-top:none;border-radius:0 0 8px 8px">
            ${contentHtml}
            <div style="text-align:center;margin-top:20px">
              <a href="${quoteUrl()}" style="display:inline-block;background:#ea580c;color:#fff;font-size:14px;font-weight:700;text-decoration:none;padding:12px 24px;border-radius:8px">Get a Quote Now</a>
            </div>
            <p style="font-size:12px;color:#888;margin-top:24px;border-top:1px solid #fce7d2;padding-top:12px;word-break:break-word">
              Fiesta Catering Co. &middot; (555) 123-4567 &middot; hello@fiestacatering.example<br>
              Orange County, CA<br>
              <a href="${unsubscribeUrl(customerId)}" style="color:#888;text-decoration:underline">Unsubscribe</a>
            </p>
          </div>
        </div>
      </td></tr>
    </table>`;

  let sent = 0;
  for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
    const batch = recipients.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(batch.map(r =>
      resend.emails.send({
        from: FROM,
        to: [r.email],
        subject: subject.trim(),
        html: buildHtml(r.id),
      })
    ));
    const failed = results.find(r => r.error);
    if (failed) {
      console.error('[broadcast] Resend error:', failed.error);
      return NextResponse.json({ error: failed.error.message, count: sent }, { status: 500 });
    }
    sent += batch.length;
  }

  const preview = mode === 'image' ? (altText || '') : message.trim().slice(0, 200);
  await supabaseAdmin.from('broadcast_log').insert({
    subject: subject.trim(),
    mode,
    recipient_count: sent,
    preview,
    image_url: mode === 'image' ? (imageUrl || null) : null,
  });

  return NextResponse.json({ count: sent });
}

export async function GET(request) {
  const authHeader = request.headers.get('Authorization');
  const token = authHeader?.replace('Bearer ', '');
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data, error } = await supabaseAdmin
    .from('broadcast_log')
    .select('*')
    .order('sent_at', { ascending: false })
    .limit(50);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data || []);
}
