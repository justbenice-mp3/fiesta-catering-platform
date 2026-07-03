'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import { supabase } from '@/lib/supabase';

function IconPlus({ cls = 'w-4 h-4' }) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>; }
function IconX({ cls = 'w-4 h-4' }) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>; }
function IconEdit({ cls = 'w-4 h-4' }) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>; }
function IconTrash({ cls = 'w-4 h-4' }) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2" /></svg>; }
function IconCheck({ cls = 'w-4 h-4' }) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>; }
function IconDownload({ cls = 'w-4 h-4' }) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" /></svg>; }
function IconReceipt({ cls = 'w-8 h-8' }) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><path d="M6 2h12a1 1 0 011 1v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21V3a1 1 0 011-1z" /><line x1="8" y1="7" x2="16" y2="7" /><line x1="8" y1="11" x2="16" y2="11" /><line x1="8" y1="15" x2="13" y2="15" /></svg>; }
function IconList({ cls = 'w-4 h-4' }) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></svg>; }

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8MB raw upload cap, before compression
const MAX_DIMENSION  = 1600;            // px — downscale anything larger
const JPEG_QUALITY    = 0.85;
const SIGNED_URL_TTL  = 3600;           // 1 hour — long enough for one admin session

// Same canvas-based compression GalleryManager.js uses — duplicated rather than shared
// since both components are otherwise self-contained, matching this codebase's existing
// per-component pattern (icons etc. are duplicated the same way).
function compressImage(file) {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') { resolve(file); return; }
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width <= MAX_DIMENSION && height <= MAX_DIMENSION) { resolve(file); return; }
      const scale = MAX_DIMENSION / Math.max(width, height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => resolve(blob ? new File([blob], file.name, { type: 'image/jpeg' }) : file),
        'image/jpeg', JPEG_QUALITY
      );
    };
    img.onerror = () => resolve(file);
    img.src = url;
  });
}

function todayStr() { return new Date().toISOString().split('T')[0]; }
function currentMonthStr() { return new Date().toISOString().slice(0, 7); }

const emptyForm = { mode: 'new', id: null, expense_date: todayStr(), description: '', amount: '', category: '', receipt_file: null, receipt_preview: null, existing_receipt_path: null };
const itemEmptyForm = { id: null, name: '', default_amount: '', category: '' };

export default function ExpensesTab() {
  const [expenses, setExpenses]   = useState([]);
  const [loading, setLoading]     = useState(true);
  const [form, setForm]           = useState(null);
  const [saving, setSaving]       = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [toast, setToast]         = useState('');
  const [monthFilter, setMonthFilter] = useState(currentMonthStr());
  const fileInputRef = useRef(null);

  // Saved expense items (reusable templates) — a separate table, independent of logged
  // expenses. Picking one only pre-fills the expense form; nothing links back to the
  // template afterward, so editing/deleting a template never touches what's already logged.
  const [items, setItems]           = useState([]);
  const [manageItemsOpen, setManageItemsOpen] = useState(false);
  const [itemForm, setItemForm]     = useState(itemEmptyForm);
  const [savingItem, setSavingItem] = useState(false);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from('expenses').select('*').order('expense_date', { ascending: false }).order('created_at', { ascending: false });
    const rows = data || [];
    // receipts live in a PRIVATE bucket — a signed URL has to be generated per row to
    // display a thumbnail/link; these are short-lived (1hr) and never stored, just
    // attached to local state for this session's render.
    const withReceiptPaths = rows.filter(r => r.receipt_path);
    if (withReceiptPaths.length) {
      const signed = await Promise.all(withReceiptPaths.map(r =>
        supabase.storage.from('receipts').createSignedUrl(r.receipt_path, SIGNED_URL_TTL)
      ));
      const urlByPath = {};
      withReceiptPaths.forEach((r, i) => { urlByPath[r.receipt_path] = signed[i].data?.signedUrl || null; });
      for (const r of rows) r.receiptSignedUrl = r.receipt_path ? urlByPath[r.receipt_path] : null;
    }
    setExpenses(rows);
    setLoading(false);
  };

  const loadItems = async () => {
    const { data } = await supabase.from('expense_items').select('*').order('name');
    setItems(data || []);
  };

  useEffect(() => { load(); loadItems(); }, []);

  const filtered = useMemo(() => {
    if (!monthFilter) return expenses;
    return expenses.filter(e => e.expense_date.startsWith(monthFilter));
  }, [expenses, monthFilter]);

  const filteredTotal = useMemo(() => filtered.reduce((s, e) => s + parseFloat(e.amount || 0), 0), [filtered]);

  const openNew  = () => setForm({ ...emptyForm, expense_date: todayStr() });
  const openEdit = (exp) => setForm({
    mode: 'edit', id: exp.id,
    expense_date: exp.expense_date, description: exp.description,
    amount: String(exp.amount), category: exp.category || '',
    receipt_file: null, receipt_preview: null, existing_receipt_path: exp.receipt_path || null,
  });
  const closeForm = () => setForm(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { alert('Please choose an image file.'); return; }
    if (file.size > MAX_FILE_BYTES) { alert('Image is too large (max 8MB).'); return; }
    setForm(f => ({ ...f, receipt_file: file, receipt_preview: URL.createObjectURL(file) }));
  };

  const handleSave = async () => {
    if (!form.description.trim()) { alert('Description is required.'); return; }
    const amountNum = parseFloat(form.amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) { alert('Enter a valid amount.'); return; }

    setSaving(true);
    try {
      let receiptPath = form.existing_receipt_path;
      if (form.receipt_file) {
        setUploading(true);
        const compressed = await compressImage(form.receipt_file);
        const ext  = (form.receipt_file.name.split('.').pop() || 'jpg').toLowerCase();
        const path = `expenses/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
        const { error: upErr } = await supabase.storage.from('receipts').upload(path, compressed, { contentType: compressed.type || 'image/jpeg' });
        setUploading(false);
        if (upErr) throw new Error('Receipt upload failed: ' + upErr.message);
        // Replacing a receipt on an existing expense — clean up the old file so it doesn't
        // sit orphaned in the bucket.
        if (form.mode === 'edit' && form.existing_receipt_path) {
          await supabase.storage.from('receipts').remove([form.existing_receipt_path]);
        }
        receiptPath = path;
      }

      const payload = {
        expense_date: form.expense_date,
        description:  form.description.trim(),
        amount:       amountNum,
        category:     form.category.trim() || null,
        receipt_path: receiptPath,
      };

      if (form.mode === 'new') {
        const { error } = await supabase.from('expenses').insert(payload);
        if (error) throw new Error(error.message);
        showToast('Expense added.');
      } else {
        const { error } = await supabase.from('expenses').update(payload).eq('id', form.id);
        if (error) throw new Error(error.message);
        showToast('Expense updated.');
      }
      setForm(null);
      await load();
    } catch (err) {
      alert(err.message);
    }
    setSaving(false);
  };

  const handleDelete = async (exp) => {
    if (exp.receipt_path) {
      const { error: removeErr } = await supabase.storage.from('receipts').remove([exp.receipt_path]);
      if (removeErr) console.error('[expenses] receipt file delete failed (row will still be removed):', removeErr.message);
    }
    const { error } = await supabase.from('expenses').delete().eq('id', exp.id);
    if (error) { alert('Delete failed: ' + error.message); return; }
    setExpenses(prev => prev.filter(e => e.id !== exp.id));
    setConfirmDelete(null);
    showToast('Expense deleted.');
  };

  // Pre-fills the open expense form from a saved item — still fully editable afterward,
  // and the dropdown itself always resets (it's a one-shot trigger, not a bound value), so
  // picking the same or a different item again always works the same way.
  const applySavedItem = (itemId) => {
    const item = items.find(i => i.id === itemId);
    if (!item) return;
    setForm(f => ({
      ...f,
      description: item.name,
      amount: item.default_amount != null ? String(item.default_amount) : f.amount,
      category: item.category || f.category,
    }));
  };

  const editItem = (item) => setItemForm({
    id: item.id, name: item.name,
    default_amount: item.default_amount != null ? String(item.default_amount) : '',
    category: item.category || '',
  });
  const cancelItemEdit = () => setItemForm(itemEmptyForm);

  const saveItem = async () => {
    if (!itemForm.name.trim()) { alert('Name is required.'); return; }
    if (itemForm.default_amount.trim()) {
      const n = parseFloat(itemForm.default_amount);
      if (!Number.isFinite(n) || n <= 0) { alert('Default amount must be a positive number, or left blank.'); return; }
    }
    setSavingItem(true);
    const payload = {
      name: itemForm.name.trim(),
      default_amount: itemForm.default_amount.trim() ? parseFloat(itemForm.default_amount) : null,
      category: itemForm.category.trim() || null,
    };
    const { error } = itemForm.id
      ? await supabase.from('expense_items').update(payload).eq('id', itemForm.id)
      : await supabase.from('expense_items').insert(payload);
    setSavingItem(false);
    if (error) { alert(error.message); return; }
    showToast(itemForm.id ? 'Saved item updated.' : 'Saved item added.');
    setItemForm(itemEmptyForm);
    await loadItems();
  };

  const deleteItem = async (item) => {
    if (!window.confirm(`Remove "${item.name}" from saved items? This will not affect any expenses already logged.`)) return;
    const { error } = await supabase.from('expense_items').delete().eq('id', item.id);
    if (error) { alert(error.message); return; }
    setItems(prev => prev.filter(i => i.id !== item.id));
    showToast('Saved item removed.');
  };

  const exportCSV = () => {
    const headers = ['Date', 'Description', 'Category', 'Amount'];
    const rows = filtered.map(e => [e.expense_date, e.description, e.category || '', parseFloat(e.amount).toFixed(2)]);
    rows.push(['', '', 'Total', filteredTotal.toFixed(2)]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `expenses-${monthFilter || 'all'}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#1f140f]">Expenses</h2>
          <p className="text-sm text-gray-500">Log business expenses and snap a photo of the receipt.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setManageItemsOpen(true)}
            className="flex items-center gap-1.5 text-xs text-gray-500 border border-gray-200 px-3 py-2.5 rounded-lg hover:border-[#ea580c] hover:text-[#ea580c] transition"
          >
            <IconList cls="w-4 h-4" /> Manage Items
          </button>
          <button
            onClick={openNew}
            className="flex items-center gap-1.5 bg-[#ea580c] text-white px-4 py-2.5 rounded-lg font-semibold text-sm hover:bg-[#c2410c] transition"
          >
            <IconPlus cls="w-4 h-4" /> Add Expense
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-700 text-sm font-semibold px-4 py-2.5 rounded-lg">
          <IconCheck cls="w-4 h-4" /> {toast}
        </div>
      )}

      {/* Month filter + total + export */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex items-center gap-3 flex-wrap">
        <input
          type="month"
          value={monthFilter}
          onChange={e => setMonthFilter(e.target.value)}
          className="p-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]"
        />
        {monthFilter && (
          <button onClick={() => setMonthFilter('')} className="text-xs font-semibold text-gray-500 hover:text-gray-800 border border-gray-200 hover:border-gray-400 px-3 py-2 rounded-lg transition">
            Show All
          </button>
        )}
        <div className="ml-auto flex items-center gap-4">
          <p className="text-sm font-bold text-[#1f140f]">
            Total{monthFilter ? '' : ' (all)'}: <span className="text-[#ea580c]">${filteredTotal.toFixed(2)}</span>
          </p>
          <button
            onClick={exportCSV}
            disabled={filtered.length === 0}
            className="flex items-center gap-1.5 text-xs text-gray-500 border border-gray-200 px-3 py-2 rounded-lg hover:border-[#ea580c] hover:text-[#ea580c] transition disabled:opacity-50"
          >
            <IconDownload cls="w-4 h-4" /> Export Expenses CSV
          </button>
        </div>
      </div>

      {/* List */}
      {loading ? (
        <p className="text-center text-gray-400 py-12">Loading expenses…</p>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <p className="text-gray-400 mb-1">No expenses{monthFilter ? ' for this month' : ''}.</p>
          <p className="text-sm text-gray-400">Click <strong className="text-gray-600">Add Expense</strong> to log one.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm divide-y divide-gray-100">
          {filtered.map(exp => (
            <div key={exp.id} className="flex items-start gap-3 p-4">
              {exp.receiptSignedUrl ? (
                <a href={exp.receiptSignedUrl} target="_blank" rel="noopener noreferrer" className="shrink-0">
                  <img src={exp.receiptSignedUrl} alt="Receipt" className="w-14 h-14 rounded-lg object-cover border border-gray-200" />
                </a>
              ) : (
                <div className="w-14 h-14 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-center text-gray-300 shrink-0">
                  <IconReceipt cls="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-gray-900 truncate">{exp.description}</p>
                  <p className="font-bold text-[#ea580c] shrink-0">${parseFloat(exp.amount).toFixed(2)}</p>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  {new Date(exp.expense_date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  {exp.category ? ` · ${exp.category}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button onClick={() => openEdit(exp)} className="p-2 text-gray-400 hover:text-[#ea580c] hover:bg-orange-50 rounded-lg transition" title="Edit">
                  <IconEdit cls="w-4 h-4" />
                </button>
                <button onClick={() => setConfirmDelete(exp)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition" title="Delete">
                  <IconTrash cls="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit form modal */}
      {form && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={closeForm}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#1f140f]">{form.mode === 'new' ? 'Add Expense' : 'Edit Expense'}</h3>
              <button onClick={closeForm} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition">
                <IconX cls="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {items.length > 0 && (
                <div>
                  <label className="text-xs font-bold text-gray-500 block mb-1">Saved Item (optional)</label>
                  <select
                    value=""
                    onChange={e => applySavedItem(e.target.value)}
                    className="w-full p-3 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:border-[#ea580c]"
                  >
                    <option value="">Pick a saved item to fill in below…</option>
                    {items.map(item => (
                      <option key={item.id} value={item.id}>
                        {item.name}{item.default_amount != null ? ` — $${parseFloat(item.default_amount).toFixed(2)}` : ''}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-400 mt-1">Or just type a one-off below — picking an item only fills in the fields, everything stays editable.</p>
                </div>
              )}
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Date</label>
                <input type="date" value={form.expense_date} onChange={e => setForm(f => ({ ...f, expense_date: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Description *</label>
                <input type="text" placeholder="e.g. Propane refill" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Amount *</label>
                <input type="number" min="0.01" step="0.01" placeholder="0.00" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Category (optional)</label>
                <input type="text" placeholder="e.g. Supplies, Fuel, Equipment" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Receipt Photo (optional)</label>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" id="receipt-upload-input" />
                <div className="flex items-center gap-3">
                  {(form.receipt_preview || form.existing_receipt_path) && (
                    <img
                      src={form.receipt_preview || expenses.find(e => e.id === form.id)?.receiptSignedUrl}
                      alt="Receipt preview"
                      className="w-14 h-14 rounded-lg object-cover border border-gray-200"
                    />
                  )}
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-semibold text-gray-600 border border-gray-300 hover:border-[#ea580c] hover:text-[#ea580c] px-3 py-2 rounded-lg transition"
                  >
                    {form.existing_receipt_path || form.receipt_file ? 'Replace Photo' : 'Add Photo'}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex gap-2 mt-6">
              <button onClick={closeForm} className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg font-semibold text-sm hover:bg-gray-50 transition">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="flex-1 px-4 py-2.5 bg-[#ea580c] text-white rounded-lg font-semibold text-sm hover:bg-[#c2410c] transition disabled:opacity-50">
                {uploading ? 'Uploading…' : saving ? 'Saving…' : 'Save Expense'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setConfirmDelete(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-[#1f140f] mb-2">Delete this expense?</h3>
            <p className="text-sm text-gray-500 mb-6">
              {confirmDelete.description} — ${parseFloat(confirmDelete.amount).toFixed(2)}. This also deletes the receipt photo, if any. This cannot be undone.
            </p>
            <div className="flex gap-2">
              <button onClick={() => setConfirmDelete(null)} className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg font-semibold text-sm hover:bg-gray-50 transition">Cancel</button>
              <button onClick={() => handleDelete(confirmDelete)} className="flex-1 px-4 py-2.5 bg-red-600 text-white rounded-lg font-semibold text-sm hover:bg-red-700 transition">Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* Manage Saved Items */}
      {manageItemsOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => { setManageItemsOpen(false); cancelItemEdit(); }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-bold text-[#1f140f]">Manage Saved Items</h3>
              <button onClick={() => { setManageItemsOpen(false); cancelItemEdit(); }} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition">
                <IconX cls="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-gray-500 mb-4">Common expenses to quickly pick from when logging a new one. Removing one here never affects expenses already logged.</p>

            {/* Add/edit item form */}
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 mb-4 space-y-2">
              <div className="grid sm:grid-cols-2 gap-2">
                <input
                  type="text" placeholder="Name * (e.g. Propane refill)"
                  value={itemForm.name} onChange={e => setItemForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]"
                />
                <input
                  type="number" min="0.01" step="0.01" placeholder="Default $ (optional)"
                  value={itemForm.default_amount} onChange={e => setItemForm(f => ({ ...f, default_amount: e.target.value }))}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]"
                />
              </div>
              <input
                type="text" placeholder="Category (optional)"
                value={itemForm.category} onChange={e => setItemForm(f => ({ ...f, category: e.target.value }))}
                className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]"
              />
              <div className="flex gap-2">
                <button onClick={saveItem} disabled={savingItem} className="flex-1 px-3 py-2 bg-[#ea580c] text-white rounded-lg font-semibold text-sm hover:bg-[#c2410c] transition disabled:opacity-50">
                  {savingItem ? 'Saving…' : itemForm.id ? 'Save Changes' : 'Add Item'}
                </button>
                {itemForm.id && (
                  <button onClick={cancelItemEdit} className="px-3 py-2 border border-gray-300 text-gray-700 rounded-lg font-semibold text-sm hover:bg-gray-50 transition">Cancel</button>
                )}
              </div>
            </div>

            {/* List */}
            <div className="border border-gray-200 rounded-lg divide-y divide-gray-100">
              {items.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-6">No saved items yet.</p>
              )}
              {items.map(item => (
                <div key={item.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-gray-800 truncate">{item.name}</p>
                    <p className="text-xs text-gray-500">
                      {item.default_amount != null ? `$${parseFloat(item.default_amount).toFixed(2)}` : 'No default amount'}
                      {item.category ? ` · ${item.category}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => editItem(item)} className="p-1.5 text-gray-400 hover:text-[#ea580c] hover:bg-orange-50 rounded-lg transition" title="Edit">
                      <IconEdit cls="w-4 h-4" />
                    </button>
                    <button onClick={() => deleteItem(item)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition" title="Remove">
                      <IconTrash cls="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
