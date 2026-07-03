import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { verifyUnsubscribeToken } from '@/lib/unsubscribe'
import { checkRateLimit } from '@/lib/ratelimit'

function page({ title, message, ok }) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif">
  <div style="max-width:480px;margin:80px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.07);text-align:center">
    <div style="background:${ok ? '#ea580c' : '#6b7280'};padding:24px 32px">
      <p style="margin:0;font-size:20px;font-weight:800;color:#ffffff">Fiesta Catering Co.</p>
    </div>
    <div style="padding:32px">
      <p style="font-size:16px;color:#1f140f;margin:0">${message}</p>
    </div>
  </div>
</body>
</html>`
}

export async function GET(request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  const rl = await checkRateLimit(`unsubscribe:${ip}`, { requests: 10, window: '1 m' })
  if (!rl.success) {
    return new NextResponse(page({ title: 'Rate limited', message: 'Too many requests. Please try again in a moment.', ok: false }), {
      status: 429,
      headers: { 'Content-Type': 'text/html' },
    })
  }

  const token = new URL(request.url).searchParams.get('token')
  const customerId = verifyUnsubscribeToken(token)

  if (!customerId) {
    return new NextResponse(page({ title: 'Invalid link', message: 'This unsubscribe link is invalid or expired.', ok: false }), {
      status: 400,
      headers: { 'Content-Type': 'text/html' },
    })
  }

  const { error } = await supabaseAdmin
    .from('customers')
    .update({ mailing_list: false })
    .eq('id', customerId)

  if (error) {
    return new NextResponse(page({ title: 'Error', message: 'Something went wrong. Please try again later.', ok: false }), {
      status: 500,
      headers: { 'Content-Type': 'text/html' },
    })
  }

  return new NextResponse(page({ title: 'Unsubscribed', message: "You've been unsubscribed from the Fiesta Catering Co. mailing list.", ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'text/html' },
  })
}
