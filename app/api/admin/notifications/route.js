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
    const { data, error } = await supabaseAdmin
      .from('notifications').select('*')
      .order('created_at', { ascending: false }).limit(100);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data || []);
  } catch (err) {
    return NextResponse.json({ error: err?.message }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    if (!await verify(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json();
    const { action, ids } = body;

    if (!['markRead', 'markUnread', 'clear'].includes(action)) {
      return NextResponse.json({ error: "action must be 'markRead', 'markUnread', or 'clear'" }, { status: 400 });
    }
    const isAll = ids === 'all';
    if (!isAll && (!Array.isArray(ids) || ids.length === 0)) {
      return NextResponse.json({ error: "ids must be a non-empty array, or 'all'" }, { status: 400 });
    }

    let query = action === 'clear'
      ? supabaseAdmin.from('notifications').delete()
      : supabaseAdmin.from('notifications').update({ read: action === 'markRead' });
    query = isAll ? query.not('id', 'is', null) : query.in('id', ids);

    const { data, error } = await query.select('id');
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, action, count: data?.length || 0 });
  } catch (err) {
    return NextResponse.json({ error: err?.message }, { status: 500 });
  }
}
