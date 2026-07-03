import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { getSquareClient, resolveSquareEnv } from '@/lib/square';

async function verify(req) {
  const token = req.headers.get('authorization')?.slice(7);
  if (!token) return false;
  const { data: { user } } = await supabaseAdmin.auth.getUser(token);
  return !!user;
}

export async function POST(req) {
  try {
    if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const env      = await resolveSquareEnv();
    const isProd   = env === 'production';
    const tokenVar = isProd ? 'SQUARE_ACCESS_TOKEN' : 'SQUARE_ACCESS_TOKEN_SAND';
    if (!process.env[tokenVar]) {
      return NextResponse.json({ error: `Missing env var: ${tokenVar}` }, { status: 503 });
    }

    const client = await getSquareClient();

    const squareCustomers = [];
    let cursor; // Square's listCustomers takes positional args (cursor, limit, ...) — passing
                // an options object like { cursor } here fails type validation ("Expected
                // Optional<string> but found 'object'") because it gets bound to the cursor param.
    do {
      let resp;
      try {
        resp = await client.customersApi.listCustomers(cursor);
      } catch (err) {
        const detail = err?.errors?.length
          ? err.errors.map(e => [e.category, e.code, e.field, e.detail].filter(Boolean).join(': ')).join(' | ')
          : (err?.message || 'Square list failed');
        console.error('[import-customers] listCustomers failed:', detail);
        return NextResponse.json({ error: detail, square_errors: err?.errors || undefined }, { status: 502 });
      }
      for (const c of resp.result.customers || []) {
        squareCustomers.push(c);
      }
      cursor = typeof resp.result.cursor === 'string' && resp.result.cursor ? resp.result.cursor : undefined;
    } while (cursor);

    let imported = 0;

    for (const sc of squareCustomers) {
      const email = sc.emailAddress?.trim().toLowerCase();
      if (!email) continue;

      const givenName  = sc.givenName  || '';
      const familyName = sc.familyName || '';
      const fullName   = [givenName, familyName].filter(Boolean).join(' ') || sc.companyName || email;
      const phone      = sc.phoneNumber || null;

      const { data: existing } = await supabaseAdmin
        .from('customers').select('id, name, phone, square_customer_id')
        .eq('email', email).single();

      if (existing) {
        const updates = { square_customer_id: sc.id };
        if (!existing.name && fullName)  updates.name  = fullName;
        if (!existing.phone && phone)    updates.phone = phone;
        if (Object.keys(updates).length > 1 || !existing.square_customer_id) {
          await supabaseAdmin.from('customers').update(updates).eq('id', existing.id);
        }
      } else {
        await supabaseAdmin.from('customers').insert({
          name:               fullName,
          first_name:         givenName || null,
          last_name:          familyName || null,
          email,
          phone,
          square_customer_id: sc.id,
        });
      }
      imported++;
    }

    return NextResponse.json({ imported });
  } catch (err) {
    console.error('[import-customers] unexpected error:', err);
    return NextResponse.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
