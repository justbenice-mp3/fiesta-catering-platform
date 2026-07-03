import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

// app_settings has no public RLS policy (admin-only by design — see /api/admin/settings),
// so the public order form can't read it directly. This route exposes only the values that
// are safe and needed on the public quote form: the deposit/balance disclaimer text and the
// three package prices, all kept editable in app_settings (not hardcoded). Nothing else from
// app_settings (payment handles, Square environment, etc.) is returned here.
export async function GET() {
  try {
    const { data } = await supabaseAdmin
      .from('app_settings').select('key, value')
      .in('key', ['deposit_balance_disclaimer', 'package_price_basic', 'package_price_complete', 'package_price_supreme']);
    const settings = {};
    for (const row of (data || [])) settings[row.key] = row.value;
    return NextResponse.json({
      deposit_balance_disclaimer: settings.deposit_balance_disclaimer || null,
      package_price_basic:        settings.package_price_basic ?? null,
      package_price_complete:     settings.package_price_complete ?? null,
      package_price_supreme:      settings.package_price_supreme ?? null,
    });
  } catch (err) {
    return NextResponse.json({ deposit_balance_disclaimer: null, package_price_basic: null, package_price_complete: null, package_price_supreme: null });
  }
}
