'use client';
import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';

function IconPlus({cls='w-4 h-4'}) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>; }
function IconX({cls='w-4 h-4'}) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>; }
function IconEdit({cls='w-4 h-4'}) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>; }
function IconArchive({cls='w-4 h-4'}) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>; }
function IconRestore({cls='w-4 h-4'}) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>; }
function IconTrash({cls='w-4 h-4'}) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>; }
function IconWarning({cls='w-4 h-4'}) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01"/></svg>; }
function IconCheck({cls='w-4 h-4'}) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>; }
function IconRefresh({cls='w-4 h-4'}) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>; }
function IconUpload({cls='w-4 h-4'}) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M16 12l-4-4-4 4M12 8v8"/></svg>; }
function IconLink({cls='w-4 h-4'}) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></svg>; }

const BASIC_PROTEIN_NAMES = ['chicken', 'steak', 'steak (asada)', 'pork (al pastor)'];
// Add-ons are billed per-guest by default (guac, street dogs, elotes, esquites). Aguas Frescas
// is the one exception — it's a flat per-jug charge, not scaled by guest count.
const FLAT_FEE_ADDON_NAMES = ['aguas frescas'];
function isFlatFeeAddon(name) {
  return FLAT_FEE_ADDON_NAMES.includes((name || '').toLowerCase().trim());
}

const INGREDIENT_IMAGES_FALLBACK = {
  'Chicken':           'https://images.unsplash.com/photo-1532550907401-a500c9a57435?w=400&q=80',
  'Steak':             'https://images.unsplash.com/photo-1606728035253-49e8a23146de?w=400&q=80',
  'Steak (Asada)':     'https://images.unsplash.com/photo-1606728035253-49e8a23146de?w=400&q=80',
  'Pork (Al Pastor)':  'https://images.unsplash.com/photo-1529042410759-befb1204b468?w=400&q=80',
  'Fresh Guacamole':   'https://images.unsplash.com/photo-1568158879083-c42860933ed7?w=400&q=80',
  'Elotes':            'https://images.unsplash.com/photo-1597733336794-5a8a4e4f2f0b?w=400&q=80',
  'Esquites':          'https://images.unsplash.com/photo-1597733336794-5a8a4e4f2f0b?w=400&q=80',
  'Aguas Frescas':     'https://images.unsplash.com/photo-1497534446932-c925b458314e?w=400&q=80',
  'LA Street Dogs':    'https://images.unsplash.com/photo-1619740455993-9e612b1af08a?w=400&q=80',
};

function isBasicProtein(name, type) {
  if (type !== 'protein') return false;
  return BASIC_PROTEIN_NAMES.includes((name || '').toLowerCase().trim());
}

async function getToken() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token || '';
}

export default function MenuManager() {
  const [view, setView] = useState('active');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [form, setForm] = useState(null);
  const [confirmRemove, setConfirmRemove] = useState(null);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState('');
  const fileInputRef = useRef(null);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('ingredients')
      .select('*')
      .order('category')
      .order('display_order');
    setItems(data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3500); };

  const activeItems   = items.filter(i => !i.archived);
  const archivedItems = items.filter(i => i.archived);
  const proteins      = activeItems.filter(i => i.category === 'protein');
  const addons        = activeItems.filter(i => i.category !== 'protein');
  const attentionCount = activeItems.filter(i => i.needs_attention).length;

  const selectedActiveItems   = activeItems.filter(i => selectedIds.has(i.id));
  const selectedArchivedItems = archivedItems.filter(i => selectedIds.has(i.id));

  const toggleSelect = (id) => {
    setSelectedIds(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });
  };

  const handleArchive = async () => {
    if (selectedActiveItems.length === 0) return;
    await supabase.from('ingredients')
      .update({ archived: true, is_active: false })
      .in('id', [...selectedIds]);
    setItems(prev => prev.map(i => selectedIds.has(i.id) ? { ...i, archived: true, is_active: false } : i));
    setSelectedIds(new Set());
    showToast(`Archived ${selectedActiveItems.length} item${selectedActiveItems.length > 1 ? 's' : ''}.`);
  };

  const handleRestore = async () => {
    if (selectedArchivedItems.length === 0) return;
    await supabase.from('ingredients')
      .update({ archived: false, is_active: true })
      .in('id', [...selectedIds]);
    setItems(prev => prev.map(i => selectedIds.has(i.id) ? { ...i, archived: false, is_active: true } : i));
    setSelectedIds(new Set());
    showToast(`Restored ${selectedArchivedItems.length} item${selectedArchivedItems.length > 1 ? 's' : ''}.`);
  };

  const handleRemovePermanent = async (item) => {
    const token = await getToken();
    if (item.square_catalog_id) {
      try {
        const meta = JSON.parse(item.square_catalog_id);
        if (meta?.i) {
          await fetch(`/api/admin/square/delete-catalog-item?itemId=${encodeURIComponent(meta.i)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          });
        }
      } catch {}
    }
    await supabase.from('ingredients').delete().eq('id', item.id);
    setItems(prev => prev.filter(i => i.id !== item.id));
    setConfirmRemove(null);
    showToast('Item permanently removed.');
  };

  const handleVerifySquare = async () => {
    setVerifying(true);
    const token = await getToken();
    try {
      const res = await fetch('/api/admin/square/verify-catalog', {
        headers: { Authorization: `Bearer ${token}` },
      });
      let data = {};
      try { data = await res.json(); } catch {}
      if (res.ok) {
        showToast(`Checked ${data.checked} items — ${data.flagged} need attention.`);
        load();
      } else {
        alert(data.error || 'Verification failed.');
      }
    } catch (e) {
      alert('Verification error: ' + e.message);
    }
    setVerifying(false);
  };

  const handleReaddToSquare = async () => {
    setSyncing(true);
    const token = await getToken();
    try {
      const res = await fetch('/api/admin/square/sync-catalog', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      let data = {};
      try { data = await res.json(); } catch {}
      if (res.ok) {
        showToast(`Re-synced ${data.synced} items to Square.`);
        load();
      } else {
        alert(data.error || 'Sync failed.');
      }
    } catch (e) {
      alert('Sync error: ' + e.message);
    }
    setSyncing(false);
  };

  const handleClearAttention = async (item) => {
    await supabase.from('ingredients')
      .update({ needs_attention: false, is_active: false })
      .eq('id', item.id);
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, needs_attention: false, is_active: false } : i));
    showToast(`${item.name} hidden from menu.`);
  };

  const handleDeleteItem = async (item) => {
    if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
    if (!window.confirm(`Are you absolutely sure? This permanently deletes "${item.name}" and cannot be recovered.`)) return;
    const { error } = await supabase.from('ingredients').delete().eq('id', item.id);
    if (error) { alert('Delete failed: ' + error.message); return; }
    setItems(prev => prev.filter(i => i.id !== item.id));
    showToast(`${item.name} permanently deleted.`);
  };

  const handleInlineSave = async (id, updates) => {
    const item = items.find(i => i.id === id);
    if (!item) return;
    const basic = isBasicProtein(updates.name, item.category);
    const payload = {
      name: updates.name.trim(),
      surcharge: basic ? 0 : parseFloat(updates.surcharge) || 0,
      is_premium: !basic,
    };
    const { data: updated, error } = await supabase
      .from('ingredients').update(payload).eq('id', id).select().single();
    if (error) { alert('Save failed: ' + error.message); return; }
    if (updated) {
      setItems(prev => prev.map(i => i.id === id ? { ...i, ...updated } : i));
      showToast(`${updated.name} saved. Syncing to Square…`);
      const token = await getToken();
      const syncRes = await fetch('/api/admin/square/sync-catalog', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      if (syncRes.ok) showToast(`${updated.name} saved and synced.`);
    }
  };

  const handleOpenNew = () => {
    setForm({ mode: 'new', name: '', type: 'protein', surcharge: '', photo_url: '', photo_file: null, photo_preview: '' });
  };

  const handleOpenEdit = () => {
    const [item] = selectedActiveItems;
    if (!item) return;
    setForm({
      mode: 'edit',
      id: item.id,
      name: item.name,
      type: item.category === 'protein' ? 'protein' : 'addon',
      surcharge: item.surcharge ? String(item.surcharge) : '',
      photo_url: item.image_url || '',
      photo_file: null,
      photo_preview: item.image_url || '',
    });
  };

  const handleFormFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const preview = URL.createObjectURL(file);
    setForm(f => ({ ...f, photo_file: file, photo_preview: preview, photo_url: '' }));
  };

  const handleSave = async () => {
    if (!form.name.trim()) { alert('Item name is required.'); return; }
    if (form.mode === 'new' && !form.photo_file && !form.photo_url.trim()) { alert('A photo is required. Upload a file or paste a URL.'); return; }
    const basic = isBasicProtein(form.name, form.type);
    if (!basic && !form.surcharge.trim()) { alert('A price/surcharge amount is required for premium items.'); return; }

    setSaving(true);
    try {
      let imageUrl = form.photo_url.trim();

      if (form.photo_file) {
        const ext = form.photo_file.name.split('.').pop() || 'jpg';
        const path = `menu/${Date.now()}-${form.name.replace(/[^a-zA-Z0-9]/g, '_')}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('public-assets')
          .upload(path, form.photo_file, { upsert: true });
        if (upErr) throw new Error(`Photo upload failed: ${upErr.message}`);
        const { data: urlData } = supabase.storage.from('public-assets').getPublicUrl(path);
        imageUrl = urlData.publicUrl;
      }

      const payload = {
        name:            form.name.trim(),
        category:        form.type === 'protein' ? 'protein' : 'addon',
        is_premium:      !basic,
        surcharge:       basic ? 0 : parseFloat(form.surcharge) || 0,
        image_url:       imageUrl || null,
        is_active:       true,
        archived:        false,
        needs_attention: false,
      };

      if (form.mode === 'new') {
        const { data: newItem, error } = await supabase
          .from('ingredients').insert(payload).select().single();
        if (error) throw new Error(error.message);
        setItems(prev => [...prev, newItem]);
      } else {
        const { data: updated, error } = await supabase
          .from('ingredients').update(payload).eq('id', form.id).select().single();
        if (error) throw new Error(error.message);
        if (updated) setItems(prev => prev.map(i => i.id === updated.id ? updated : i));
      }

      setForm(null);
      setSelectedIds(new Set());
      showToast(`${payload.name} saved. Syncing to Square…`);

      const token = await getToken();
      const syncRes = await fetch('/api/admin/square/sync-catalog', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (syncRes.ok) {
        load();
        showToast(`${payload.name} saved and synced to Square.`);
      } else {
        let syncData = {};
        try { syncData = await syncRes.json(); } catch {}
        showToast(`${payload.name} saved. Square sync failed: ${syncData.error || 'unknown error'}`);
      }
    } catch (e) {
      alert('Error: ' + e.message);
    }
    setSaving(false);
  };

  const basic = form ? isBasicProtein(form.name, form.type) : false;

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#1f140f]">Menu Management</h2>
          <p className="text-sm text-gray-500 mt-0.5">Manage proteins and add-ons shown to customers.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {attentionCount > 0 && (
            <span className="flex items-center gap-1.5 bg-orange-100 text-orange-700 text-xs font-bold px-3 py-1.5 rounded-lg">
              <IconWarning cls="w-3.5 h-3.5" /> {attentionCount} need{attentionCount === 1 ? 's' : ''} attention
            </span>
          )}
          <button onClick={handleReaddToSquare} disabled={syncing}
            className="flex items-center gap-1.5 text-sm font-semibold text-[#1f140f] border border-gray-200 px-4 py-2 rounded-lg hover:bg-gray-50 transition disabled:opacity-50">
            <IconRefresh cls="w-3.5 h-3.5" /> {syncing ? 'Syncing…' : 'Square Sync'}
          </button>
          <button onClick={handleOpenNew}
            className="flex items-center gap-1.5 text-sm font-semibold bg-[#ea580c] text-white px-4 py-2 rounded-lg hover:bg-[#c2410c] transition">
            <IconPlus /> New Item
          </button>
        </div>
      </div>

      {/* Sub-tab toggle */}
      <div className="flex border-b border-gray-200">
        {[
          { key: 'active',   label: 'Active' },
          { key: 'archived', label: `Archived${archivedItems.length ? ` (${archivedItems.length})` : ''}` },
        ].map(t => (
          <button key={t.key} onClick={() => { setView(t.key); setSelectedIds(new Set()); }}
            className={`px-5 py-2.5 text-sm font-semibold border-b-2 -mb-px transition ${view === t.key ? 'border-[#ea580c] text-[#ea580c]' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-center text-gray-400 py-16">Loading menu…</p>
      ) : view === 'active' ? (
        <div className="space-y-4">
          {selectedActiveItems.length > 0 && (
            <div className="flex items-center gap-2 bg-orange-50 border border-orange-100 rounded-xl px-4 py-2.5">
              <span className="text-sm font-semibold text-gray-700">{selectedActiveItems.length} selected</span>
              <div className="flex gap-2 ml-auto">
                {selectedActiveItems.length === 1 && (
                  <button onClick={handleOpenEdit}
                    className="flex items-center gap-1.5 text-sm font-semibold text-[#ea580c] border border-[#ea580c]/40 hover:bg-orange-50 px-3 py-1.5 rounded-lg transition">
                    <IconEdit /> Modify
                  </button>
                )}
                <button onClick={handleArchive}
                  className="flex items-center gap-1.5 text-sm font-semibold text-gray-600 border border-gray-200 hover:bg-gray-100 px-3 py-1.5 rounded-lg transition">
                  <IconArchive /> Archive
                </button>
              </div>
            </div>
          )}
          {proteins.length > 0 && (
            <ItemGroup title="Proteins" items={proteins} selectedIds={selectedIds} onToggle={toggleSelect}
              onToggleAll={(ids, allSel) => setSelectedIds(prev => { const s = new Set(prev); ids.forEach(id => allSel ? s.delete(id) : s.add(id)); return s; })}
              onReaddToSquare={handleReaddToSquare} onClearAttention={handleClearAttention} onDeleteItem={handleDeleteItem} syncing={syncing} onInlineSave={handleInlineSave} />
          )}
          {addons.length > 0 && (
            <ItemGroup title="Add-Ons" items={addons} selectedIds={selectedIds} onToggle={toggleSelect}
              onToggleAll={(ids, allSel) => setSelectedIds(prev => { const s = new Set(prev); ids.forEach(id => allSel ? s.delete(id) : s.add(id)); return s; })}
              onReaddToSquare={handleReaddToSquare} onClearAttention={handleClearAttention} onDeleteItem={handleDeleteItem} syncing={syncing} onInlineSave={handleInlineSave} />
          )}
          {proteins.length === 0 && addons.length === 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-8 text-center">
              <p className="text-yellow-800 font-semibold">No active menu items.</p>
              <p className="text-yellow-600 text-sm mt-1">Click "New Item" to add your first item.</p>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {selectedArchivedItems.length > 0 && (
            <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5">
              <span className="text-sm font-semibold text-gray-700">{selectedArchivedItems.length} selected</span>
              <div className="flex gap-2 ml-auto">
                <button onClick={handleRestore}
                  className="flex items-center gap-1.5 text-sm font-semibold text-green-700 border border-green-300 hover:bg-green-50 px-3 py-1.5 rounded-lg transition">
                  <IconRestore /> Restore
                </button>
                <button onClick={() => { if (selectedArchivedItems.length === 1) setConfirmRemove(selectedArchivedItems[0]); }}
                  disabled={selectedArchivedItems.length !== 1}
                  className="flex items-center gap-1.5 text-sm font-semibold text-red-600 border border-red-200 hover:bg-red-50 px-3 py-1.5 rounded-lg transition disabled:opacity-40 disabled:cursor-not-allowed">
                  <IconTrash /> Remove
                </button>
              </div>
            </div>
          )}
          {archivedItems.length === 0 ? (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-8 text-center">
              <p className="text-gray-500 font-semibold">No archived items.</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="divide-y divide-gray-100">
                {archivedItems.map(item => (
                  <div key={item.id}
                    className={`flex items-center gap-3 px-5 py-3.5 hover:bg-gray-50 transition ${selectedIds.has(item.id) ? 'bg-blue-50' : ''}`}>
                    <input type="checkbox" checked={selectedIds.has(item.id)} onChange={() => toggleSelect(item.id)}
                      className="accent-[#ea580c] w-4 h-4 shrink-0" />
                    {item.image_url && (
                      <img src={item.image_url} alt={item.name} className="w-8 h-8 rounded object-cover shrink-0"
                        onError={e => { e.target.style.display = 'none'; }} />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-800 truncate">{item.name}</p>
                      <p className="text-xs text-gray-400">{item.category === 'protein' ? 'Protein' : 'Add-on'}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* New / Edit form modal */}
      {form && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#1f140f]">{form.mode === 'new' ? 'New Menu Item' : 'Edit Menu Item'}</h2>
              <button onClick={() => setForm(null)} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition">
                <IconX />
              </button>
            </div>
            <div className="p-6 space-y-5">

              {/* Name */}
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide block mb-1.5">Item Name *</label>
                <input type="text" value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Chicken, Birria, Fresh Guacamole"
                  className="w-full p-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-[#ea580c]" />
              </div>

              {/* Type */}
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide block mb-1.5">Type *</label>
                <div className="flex gap-3">
                  {[{ val: 'protein', label: 'Protein' }, { val: 'addon', label: 'Add-on' }].map(t => (
                    <label key={t.val}
                      className={`flex-1 flex items-center gap-2 border-2 rounded-xl px-4 py-3 cursor-pointer transition ${form.type === t.val ? 'border-[#ea580c] bg-orange-50' : 'border-gray-200 hover:border-gray-300'}`}>
                      <input type="radio" name="menutype" value={t.val} checked={form.type === t.val}
                        onChange={() => setForm(f => ({ ...f, type: t.val }))} className="accent-[#ea580c]" />
                      <span className="text-sm font-semibold">{t.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Premium indicator */}
              {form.type === 'protein' ? (
                <div className={`text-xs font-semibold px-3 py-2 rounded-lg ${basic ? 'bg-gray-100 text-gray-600' : 'bg-orange-100 text-orange-700'}`}>
                  {basic
                    ? 'Basic protein — no surcharge (Chicken, Steak, Pork Al Pastor)'
                    : 'Premium protein — per-guest surcharge required'}
                </div>
              ) : (
                <div className="text-xs font-semibold px-3 py-2 rounded-lg bg-orange-100 text-orange-700">
                  {isFlatFeeAddon(form.name)
                    ? 'This add-on is billed as a flat fee, not per guest.'
                    : 'Add-ons are always premium — per-guest surcharge required'}
                </div>
              )}

              {/* Price / Surcharge */}
              {!basic && (
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wide block mb-1.5">
                    {form.type === 'protein' ? 'Per-Guest Surcharge *' : isFlatFeeAddon(form.name) ? 'Flat Price *' : 'Price per Guest *'}
                  </label>
                  <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden focus-within:border-[#ea580c] transition">
                    <span className="px-3 py-3 text-gray-500 font-semibold text-sm bg-gray-50 border-r border-gray-200">$</span>
                    <input type="number" step="0.01" min="0" value={form.surcharge}
                      onChange={e => setForm(f => ({ ...f, surcharge: e.target.value }))}
                      placeholder="0.00"
                      className="flex-1 p-3 text-sm focus:outline-none" />
                    <span className="px-3 py-3 text-gray-400 text-sm bg-gray-50 border-l border-gray-200">{isFlatFeeAddon(form.name) ? 'flat' : '/guest'}</span>
                  </div>
                </div>
              )}

              {/* Photo */}
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide block mb-1.5">
                  Photo {form.mode === 'new' ? '* ' : ''}
                  <span className="text-gray-400 font-normal normal-case">
                    {form.mode === 'new' ? '(upload or paste URL — required)' : '(optional replacement)'}
                  </span>
                </label>
                {form.mode === 'edit' && form.photo_preview && !form.photo_file && (
                  <div className="mb-3 flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-xl p-3">
                    <img src={form.photo_preview} alt="current" className="w-16 h-16 rounded-lg object-cover shrink-0"
                      onError={e => { e.target.style.display = 'none'; }} />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Current Photo</p>
                      <p className="text-xs text-gray-400 truncate mt-0.5">{form.photo_preview}</p>
                    </div>
                  </div>
                )}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-3 border-2 border-dashed border-gray-200 rounded-xl p-4 cursor-pointer hover:border-[#ea580c] hover:bg-orange-50/40 transition mb-3">
                  <IconUpload cls="w-5 h-5 text-gray-400 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-700">{form.photo_file ? 'Photo selected' : form.mode === 'edit' ? 'Replace photo' : 'Upload photo'}</p>
                    <p className="text-xs text-gray-400 truncate">{form.photo_file ? form.photo_file.name : 'Click to browse (JPG, PNG, WebP)'}</p>
                  </div>
                  {form.photo_file && form.photo_preview && (
                    <img src={form.photo_preview} alt="preview" className="w-14 h-14 rounded-xl object-cover shrink-0" />
                  )}
                </div>
                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFormFileChange} />
                <div className="flex items-center gap-2 border border-gray-200 rounded-xl overflow-hidden focus-within:border-[#ea580c] transition">
                  <span className="px-3 shrink-0 text-gray-400"><IconLink cls="w-4 h-4" /></span>
                  <input type="url" value={form.photo_url}
                    onChange={e => setForm(f => ({ ...f, photo_url: e.target.value, photo_file: null, photo_preview: e.target.value }))}
                    placeholder="https://… paste image URL"
                    className="flex-1 p-3 text-sm focus:outline-none" />
                </div>
                {form.photo_file && form.photo_preview && (
                  <img src={form.photo_preview} alt="preview"
                    className="mt-2 w-full h-32 rounded-xl object-cover"
                    onError={e => { e.target.style.display = 'none'; }} />
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={handleSave} disabled={saving}
                  className="flex-1 bg-[#ea580c] text-white py-3 rounded-xl font-bold text-sm hover:bg-[#c2410c] transition disabled:opacity-60">
                  {saving ? 'Saving…' : form.mode === 'new' ? 'Add & Sync to Square' : 'Save & Sync to Square'}
                </button>
                <button onClick={() => setForm(null)}
                  className="px-6 py-3 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50 transition">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm remove dialog */}
      {confirmRemove && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-8 max-w-sm w-full shadow-2xl text-center">
            <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <IconTrash cls="w-7 h-7 text-red-600" />
            </div>
            <h3 className="text-lg font-bold text-[#1f140f] mb-2">Remove permanently?</h3>
            <p className="text-sm text-gray-500 mb-6">
              <span className="font-semibold text-gray-800">{confirmRemove.name}</span> will be deleted from your menu and removed from your Square catalog.
            </p>
            <div className="flex gap-3">
              <button onClick={() => handleRemovePermanent(confirmRemove)}
                className="flex-1 bg-red-600 text-white py-3 rounded-xl font-bold hover:bg-red-700 transition">
                Remove Permanently
              </button>
              <button onClick={() => setConfirmRemove(null)}
                className="flex-1 border border-gray-200 text-gray-600 py-3 rounded-xl font-semibold hover:bg-gray-50 transition">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 bg-green-700 text-white px-5 py-3 rounded-xl shadow-lg text-sm font-bold z-50 flex items-center gap-2">
          <IconCheck /> {toast}
        </div>
      )}
    </div>
  );
}

function ItemGroup({ title, items, selectedIds, onToggle, onToggleAll, onReaddToSquare, onClearAttention, onDeleteItem, syncing, onInlineSave }) {
  const [expandedId, setExpandedId] = useState(null);
  const [inlineForm, setInlineForm] = useState({ name: '', surcharge: '' });

  const allSelected = items.length > 0 && items.every(i => selectedIds.has(i.id));

  const toggleExpand = (item) => {
    if (expandedId === item.id) {
      setExpandedId(null);
    } else {
      setExpandedId(item.id);
      setInlineForm({ name: item.name, surcharge: item.surcharge ? String(item.surcharge) : '' });
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-3">
        <input type="checkbox" checked={allSelected} onChange={() => onToggleAll(items.map(i => i.id), allSelected)}
          className="accent-[#ea580c] w-4 h-4 shrink-0" />
        <h3 className="font-bold text-sm text-[#1f140f]">{title}</h3>
      </div>
      <div className="divide-y divide-gray-100">
        {items.map(item => {
          const thumbSrc = item.image_url || INGREDIENT_IMAGES_FALLBACK[item.name];
          const isExpanded = expandedId === item.id;
          return (
          <div key={item.id} className={`${item.needs_attention ? 'border-l-4 border-orange-400' : ''}`}>
            <div
              className={`flex items-start gap-3 px-5 py-3.5 hover:bg-gray-50 transition cursor-pointer
                ${selectedIds.has(item.id) ? 'bg-blue-50 hover:bg-blue-50' : ''}
                ${isExpanded ? 'bg-orange-50 hover:bg-orange-50' : ''}`}
              onClick={() => toggleExpand(item)}
            >
              <input type="checkbox" checked={selectedIds.has(item.id)}
                onChange={() => onToggle(item.id)}
                onClick={e => e.stopPropagation()}
                className="accent-[#ea580c] w-4 h-4 shrink-0 mt-0.5" />
              {thumbSrc ? (
                <img src={thumbSrc} alt={item.name} className="w-10 h-10 rounded-lg object-cover shrink-0"
                  onError={e => { e.target.style.display = 'none'; }} />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-gray-100 shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-gray-800">{item.name}</span>
                  {item.surcharge > 0 && <span className="text-xs text-gray-400">+${Number(item.surcharge).toFixed(2)}{isFlatFeeAddon(item.name) ? ' flat' : '/guest'}</span>}
                </div>
                {item.needs_attention && (
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    <span className="flex items-center gap-1 text-orange-700 text-xs font-bold">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01"/>
                      </svg>
                      Action Required — not found in Square catalog
                    </span>
                    <button onClick={e => { e.stopPropagation(); onReaddToSquare(); }} disabled={syncing}
                      className="text-xs font-bold text-[#ea580c] border border-[#ea580c]/40 hover:bg-orange-50 px-2.5 py-1 rounded-lg transition disabled:opacity-50">
                      {syncing ? 'Syncing…' : 'Re-add to Square'}
                    </button>
                    <button onClick={e => { e.stopPropagation(); onClearAttention(item); }}
                      className="text-xs font-bold text-gray-500 border border-gray-200 hover:bg-gray-100 px-2.5 py-1 rounded-lg transition">
                      Remove from Menu
                    </button>
                    <button onClick={e => { e.stopPropagation(); onDeleteItem(item); }}
                      className="text-xs font-bold text-red-600 border border-red-200 hover:bg-red-50 px-2.5 py-1 rounded-lg transition">
                      Delete
                    </button>
                  </div>
                )}
              </div>
              <span className={`text-gray-400 shrink-0 transition-transform ${isExpanded ? 'rotate-180' : ''}`}>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
              </span>
            </div>

            {/* Inline edit form */}
            {isExpanded && (
              <div className="px-5 py-4 bg-orange-50 border-t border-orange-100" onClick={e => e.stopPropagation()}>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Quick Edit</p>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className="text-xs font-bold text-gray-500 block mb-1">Item Name</label>
                    <input type="text" value={inlineForm.name}
                      onChange={e => setInlineForm(f => ({ ...f, name: e.target.value }))}
                      className="w-full p-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#ea580c] bg-white" />
                  </div>
                  {!isBasicProtein(item.name, item.category) && (
                    <div>
                      <label className="text-xs font-bold text-gray-500 block mb-1">{isFlatFeeAddon(item.name) ? 'Flat Price ($)' : 'Per-Guest Surcharge ($)'}</label>
                      <input type="number" step="0.01" min="0" value={inlineForm.surcharge}
                        onChange={e => setInlineForm(f => ({ ...f, surcharge: e.target.value }))}
                        className="w-full p-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#ea580c] bg-white" />
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => { onInlineSave(item.id, inlineForm); setExpandedId(null); }}
                    className="bg-[#ea580c] text-white px-4 py-2 rounded-lg text-xs font-bold hover:bg-[#c2410c] transition">
                    Save
                  </button>
                  <button onClick={() => setExpandedId(null)}
                    className="px-4 py-2 border border-gray-200 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-100 transition">
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
          );
        })}
      </div>
    </div>
  );
}
