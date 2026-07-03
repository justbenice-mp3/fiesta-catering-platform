import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { getSquareClient, resolveSquareEnv, squareCall } from '@/lib/square';

const PACKAGES = [
  { key: 'basic',                name: 'Basic Package',         price: 14 },
  { key: 'complete',             name: 'Complete Package',       price: 15 },
  { key: 'supreme',              name: 'Supreme Package',        price: 16 },
  { key: '4th-protein-surcharge', name: '4th Protein Surcharge', price:  1 },
];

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
    const { data } = await supabaseAdmin
      .from('app_settings').select('value').eq('key', 'square_last_sync').single();
    return NextResponse.json({ synced_at: data?.value || null });
  } catch (err) {
    console.error('[sync-catalog] unexpected error:', err);
    return NextResponse.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const env      = await resolveSquareEnv();
    const isProd   = env === 'production';
    const tokenVar = isProd ? 'SQUARE_ACCESS_TOKEN' : 'SQUARE_ACCESS_TOKEN_SAND';
    const locVar   = isProd ? 'SQUARE_LOCATION_ID'  : 'SQUARE_LOCATION_ID_SAND';
    const missing  = [tokenVar, locVar].filter(v => !process.env[v]);
    if (missing.length) {
      return NextResponse.json({ error: `Missing env vars: ${missing.join(', ')}` }, { status: 503 });
    }

    const [{ data: ingredients }, { data: pkgRows }] = await Promise.all([
      supabaseAdmin.from('ingredients').select('id, name, surcharge, square_catalog_id')
        .eq('is_active', true).eq('archived', false).order('category').order('display_order'),
      supabaseAdmin.from('square_packages').select('*'),
    ]);

    const pkgMap = Object.fromEntries((pkgRows || []).map(p => [p.name, p]));
    const client = await getSquareClient();

    // Build specs first (without the version field) so we know which item/variation
    // ids already exist in Square — those need their current version attached before
    // upserting, or Square rejects the whole batch with INVALID_REQUEST_ERROR /
    // VERSION_MISMATCH ("Object version does not match latest database version").
    // Brand-new objects (still using a placeholder #id) never get a version.
    const specs = [];
    for (const ing of (ingredients || [])) {
      const meta = parseMeta(ing.square_catalog_id);
      specs.push({
        itemId: meta?.i || `#item-${ing.id}`,
        varId:  meta?.v || `#var-${ing.id}`,
        name:   ing.name,
        price:  Math.round((Number(ing.surcharge) || 0) * 100),
      });
    }
    for (const pkg of PACKAGES) {
      const existing = pkgMap[pkg.name];
      const meta     = parseMeta(existing?.square_catalog_id);
      specs.push({
        itemId: meta?.i || `#item-pkg-${pkg.key}`,
        varId:  meta?.v || `#var-pkg-${pkg.key}`,
        name:   pkg.name,
        price:  pkg.price * 100,
      });
    }

    const realIds = [];
    for (const s of specs) {
      if (!s.itemId.startsWith('#')) realIds.push(s.itemId);
      if (!s.varId.startsWith('#'))  realIds.push(s.varId);
    }

    const versionMap = {};
    if (realIds.length) {
      const { result: retrieved } = await squareCall('batchRetrieveCatalogObjects', () => client.catalogApi.batchRetrieveCatalogObjects({ objectIds: realIds }));
      for (const obj of (retrieved.objects || [])) {
        versionMap[obj.id] = obj.version;
      }
    }

    const objects = specs.map(s => ({
      type: 'ITEM',
      id: s.itemId,
      version: versionMap[s.itemId],
      itemData: {
        name: s.name,
        variations: [{
          type: 'ITEM_VARIATION',
          id: s.varId,
          version: versionMap[s.varId],
          itemVariationData: {
            itemId: s.itemId,
            name: 'Regular',
            pricingType: 'FIXED_PRICING',
            priceMoney: { amount: BigInt(s.price), currency: 'USD' },
          },
        }],
      },
    }));

    const { result } = await squareCall('batchUpsertCatalogObjects', () => client.catalogApi.batchUpsertCatalogObjects({
      idempotencyKey: randomUUID(),
      batches: [{ objects }],
    }));

    const idMap = {};
    for (const m of (result.idMappings || [])) {
      idMap[m.clientObjectId] = m.objectId;
    }
    const resolve = (id) => (id?.startsWith('#') ? idMap[id] : id);

    const updates = [];
    for (const ing of (ingredients || [])) {
      const meta       = parseMeta(ing.square_catalog_id);
      const realItemId = resolve(meta?.i || `#item-${ing.id}`);
      const realVarId  = resolve(meta?.v || `#var-${ing.id}`);
      if (realItemId && realVarId) {
        const newMeta = JSON.stringify({ i: realItemId, v: realVarId });
        if (newMeta !== ing.square_catalog_id) {
          updates.push(supabaseAdmin.from('ingredients')
            .update({ square_catalog_id: newMeta }).eq('id', ing.id));
        }
      }
    }

    for (const pkg of PACKAGES) {
      const existing   = pkgMap[pkg.name];
      const meta       = parseMeta(existing?.square_catalog_id);
      const realItemId = resolve(meta?.i || `#item-pkg-${pkg.key}`);
      const realVarId  = resolve(meta?.v || `#var-pkg-${pkg.key}`);
      if (realItemId && realVarId) {
        const newMeta = JSON.stringify({ i: realItemId, v: realVarId });
        updates.push(supabaseAdmin.from('square_packages')
          .update({ square_catalog_id: newMeta }).eq('name', pkg.name));
      }
    }

    const syncedAt = new Date().toISOString();
    updates.push(
      supabaseAdmin.from('app_settings')
        .upsert({ key: 'square_last_sync', value: syncedAt }, { onConflict: 'key' })
    );

    await Promise.all(updates);

    const ingIds = (ingredients || []).map(i => i.id);
    if (ingIds.length > 0) {
      await supabaseAdmin.from('ingredients').update({ needs_attention: false }).in('id', ingIds);
    }

    // Remove archived items from Square and clear their catalog IDs
    const { data: archivedWithIds } = await supabaseAdmin
      .from('ingredients')
      .select('id, square_catalog_id')
      .eq('archived', true)
      .not('square_catalog_id', 'is', null);

    if (archivedWithIds?.length) {
      const squareIds = archivedWithIds
        .map(r => { try { return JSON.parse(r.square_catalog_id)?.i; } catch { return null; } })
        .filter(Boolean);
      if (squareIds.length) {
        try {
          await client.catalogApi.batchDeleteCatalogObjects({ objectIds: squareIds });
        } catch {}
      }
      await supabaseAdmin.from('ingredients')
        .update({ square_catalog_id: null })
        .in('id', archivedWithIds.map(r => r.id));
    }

    return NextResponse.json({ synced: objects.length, removed: archivedWithIds?.length || 0, synced_at: syncedAt });
  } catch (err) {
    console.error('[sync-catalog] unexpected error:', err?.failed_step ? `(${err.failed_step})` : '', err?.message || err);
    return NextResponse.json({
      error: err?.message || 'Internal server error',
      square_errors: err?.square_errors || undefined,
      failed_step: err?.failed_step || undefined,
    }, { status: 500 });
  }
}
