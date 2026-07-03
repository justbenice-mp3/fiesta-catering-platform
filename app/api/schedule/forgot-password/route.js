import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { checkRateLimit } from '@/lib/ratelimit';

export async function POST(req) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = await checkRateLimit(`forgot-password:${ip}`, { requests: 10, window: '1 m' });
  if (!rl.success) return NextResponse.json({ error: 'Too many requests. Please try again in a moment.' }, { status: 429 });
  let body;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const username = body.username?.trim().toLowerCase();
  if (!username) return NextResponse.json({ error: 'Username required' }, { status: 400 });

  // Look up the staff member (don't reveal whether username exists)
  const { data: member } = await supabaseAdmin
    .from('staff_members')
    .select('id, name, username')
    .eq('username', username)
    .single();

  if (member && process.env.RESEND_API_KEY) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: 'Fiesta Catering Co. <noreply@fiestacatering.example>',
        to: ['hello@fiestacatering.example'],
        subject: `Password Reset Request — ${member.name}`,
        html: `
          <div style="font-family:sans-serif;max-width:600px">
            <p style="font-size:16px">Team member <strong>${member.name}</strong>
            (username: <code>${member.username}</code>) requested a password reset.</p>
            <p>Please reset their password from the <strong>Team</strong> tab in the admin dashboard.</p>
          </div>`,
      });
    } catch (e) {
      console.error('[forgot-password] email failed:', e.message);
    }
  }

  if (member) {
    const { error: notifErr } = await supabaseAdmin.from('notifications').insert({
      type: 'password_reset',
      title: `Password Reset Request`,
      body: `${member.name} (@${member.username}) requested a password reset`,
      link_tab: 'team',
    });
    if (notifErr) console.error('[forgot-password] notification failed:', notifErr.message);
  }

  // Always return success so usernames can't be enumerated
  return NextResponse.json({ ok: true });
}
