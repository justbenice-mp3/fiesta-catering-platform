import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { getSquareClient } from '@/lib/square';

async function verify(req) {
  const token = req.headers.get('authorization')?.slice(7);
  if (!token) return false;
  const { data: { user } } = await supabaseAdmin.auth.getUser(token);
  return !!user;
}

export async function DELETE(req) {
  try {
    if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const itemId = searchParams.get('itemId');
    if (!itemId) return NextResponse.json({ error: 'itemId required' }, { status: 400 });

    const client = await getSquareClient();
    const { errors } = await client.catalogApi.deleteCatalogObject(itemId);

    if (errors?.length) {
      console.error('[delete-catalog-item] Square errors:', errors);
      return NextResponse.json({ error: errors[0].detail || 'Square catalog delete failed' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[delete-catalog-item] error:', err);
    return NextResponse.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
