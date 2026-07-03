import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { getSquareClient, resolveSquareEnv } from '@/lib/square';

async function verify(req) {
  const token = req.headers.get('authorization')?.slice(7);
  if (!token) return false;
  const { data: { user } } = await supabaseAdmin.auth.getUser(token);
  return !!user;
}

function parseMeta(json) {
  try { return json ? JSON.parse(json) : null; } catch { return null; }
}

export async function GET(req) {
  try {
    if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const env = await resolveSquareEnv();
    const isProd = env === 'production';
    const tokenVar = isProd ? 'SQUARE_ACCESS_TOKEN' : 'SQUARE_ACCESS_TOKEN_SAND';
    if (!process.env[tokenVar]) {
      return NextResponse.json({ error: `Missing env var: ${tokenVar}` }, { status: 503 });
    }

    const { data: ingredients } = await supabaseAdmin
      .from('ingredients')
      .select('id, name, square_catalog_id')
      .eq('is_active', true)
      .eq('archived', false)
      .not('square_catalog_id', 'is', null);

    if (!ingredients || ingredients.length === 0) {
      return NextResponse.json({ checked: 0, flagged: 0, message: 'No synced items to check.' });
    }

    const itemIdMap = {};
    for (const ing of ingredients) {
      const meta = parseMeta(ing.square_catalog_id);
      if (meta?.i) itemIdMap[meta.i] = ing;
    }

    const objectIds = Object.keys(itemIdMap);
    if (objectIds.length === 0) {
      return NextResponse.json({ checked: 0, flagged: 0 });
    }

    const client = await getSquareClient();
    const { result, errors } = await client.catalogApi.batchRetrieveCatalogObjects({
      objectIds,
      includeDeletedObjects: false,
    });

    if (errors?.length) {
      return NextResponse.json({ error: errors[0].detail || 'Square catalog check failed' }, { status: 500 });
    }

    const foundIds = new Set((result.objects || []).map(o => o.id));
    const missingItems = objectIds.filter(id => !foundIds.has(id)).map(id => itemIdMap[id]);

    if (missingItems.length > 0) {
      await supabaseAdmin.from('ingredients')
        .update({ needs_attention: true })
        .in('id', missingItems.map(i => i.id));
    }

    return NextResponse.json({ checked: objectIds.length, flagged: missingItems.length });
  } catch (err) {
    console.error('[verify-catalog] error:', err);
    return NextResponse.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
