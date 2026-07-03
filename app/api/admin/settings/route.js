import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

async function verify(req) {
  const token = req.headers.get('authorization')?.slice(7);
  if (!token) return false;
  const { data: { user } } = await supabaseAdmin.auth.getUser(token);
  return !!user;
}

export async function GET(req) {
  try {
    if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { data } = await supabaseAdmin
      .from('app_settings').select('key, value')
      .in('key', [
        'square_environment', 'square_last_sync',
        'venmo_handle', 'zelle_contact', 'check_payable_to', 'deposit_balance_disclaimer',
        'package_price_basic', 'package_price_complete', 'package_price_supreme',
      ]);
    const settings = {};
    for (const row of (data || [])) settings[row.key] = row.value;
    return NextResponse.json(settings);
  } catch (err) {
    return NextResponse.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json();
    const ALLOWED = [
      'square_environment', 'venmo_handle', 'zelle_contact', 'check_payable_to', 'deposit_balance_disclaimer',
      'package_price_basic', 'package_price_complete', 'package_price_supreme',
    ];
    const NUMERIC_KEYS = ['package_price_basic', 'package_price_complete', 'package_price_supreme'];
    for (const key of ALLOWED) {
      if (key in body) {
        if (NUMERIC_KEYS.includes(key)) {
          const n = Number(body[key]);
          if (!Number.isFinite(n) || n < 0) {
            return NextResponse.json({ error: `${key} must be a valid non-negative number.` }, { status: 400 });
          }
        }
        await supabaseAdmin.from('app_settings')
          .upsert({ key, value: String(body[key]) }, { onConflict: 'key' });
      }
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
