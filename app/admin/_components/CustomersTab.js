'use client';
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';

const INV_COLORS = {
  draft:        'bg-gray-100 text-gray-600',
  sent:         'bg-blue-100 text-blue-700',
  invoice_sent: 'bg-indigo-100 text-indigo-700',
  confirmed:    'bg-green-200 text-green-800',
  paid:         'bg-green-100 text-green-700',
  completed:    'bg-gray-200 text-gray-700',
  past_due:     'bg-red-100 text-red-700',
};

const QUOTE_COLORS = {
  new:          'bg-blue-100 text-blue-700',
  contacted:    'bg-yellow-100 text-yellow-700',
  booked:       'bg-green-100 text-green-700',
  invoice_sent: 'bg-indigo-100 text-indigo-700',
  confirmed:    'bg-green-200 text-green-800',
  completed:    'bg-gray-200 text-gray-700',
  lead:         'bg-gray-100 text-gray-500',
  cancelled:    'bg-red-100 text-red-700',
};

function IconRefresh({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>;
}
function IconImport({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>;
}
function IconMail({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="2,7 12,13 22,7"/></svg>;
}
function IconWarning({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01"/></svg>;
}
function IconCheck({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>;
}
function IconX({cls='w-5 h-5'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
}

const BOOKING_STATUS_BADGE = {
  confirmed:   'bg-green-100 text-green-800',
  completed:   'bg-gray-100 text-gray-600',
  tentative:   'bg-blue-100 text-blue-700',
  cancelled:   'bg-gray-100 text-gray-400',
  rescheduled: 'bg-amber-100 text-amber-700',
};

function format12h(t) {
  if (!t) return '';
  const [hh, mm] = t.split(':').map(Number);
  const period = hh >= 12 ? 'PM' : 'AM';
  return `${(hh % 12) || 12}:${String(mm).padStart(2, '0')} ${period}`;
}

function IconChevron({ open }) {
  return open
    ? <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
    : <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>;
}
function IconOpen() {
  return <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"/></svg>;
}

export default function CustomersTab({ bookings = [], onOpenQuote, onOpenInvoice, onOpenEvent, externalSelectId, onClearExternalSelect }) {
  const [customers, setCustomers]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'current' | 'past_due'
  const [sortBy, setSortBy] = useState('name_asc'); // 'name_asc' | 'name_desc' | 'quotes_desc' | 'quotes_asc'
  const [selected, setSelected]     = useState(null);
  const [importing, setImporting]   = useState(false);
  const [importToast, setImportToast] = useState('');
  const [previewItem, setPreviewItem] = useState(null);
  const [expanded, setExpanded]     = useState({ quotes: false, invoices: false, events: false });

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!externalSelectId || !customers.length) return;
    const match = customers.find(c => c.id === externalSelectId);
    if (match) setSelected(match);
    onClearExternalSelect?.();
  }, [externalSelectId, customers]);

  const showToast = (msg) => { setImportToast(msg); setTimeout(() => setImportToast(''), 3000); };

  const importFromSquare = async () => {
    setImporting(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setImporting(false); return; }
    try {
      const res = await fetch('/api/admin/square/import-customers', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json();
      if (!res.ok) { alert(data.error || 'Import failed.'); setImporting(false); return; }
      await load();
      showToast(`Imported ${data.imported} customer${data.imported !== 1 ? 's' : ''} from Square.`);
    } catch (e) {
      alert('Import failed: ' + e.message);
    }
    setImporting(false);
  };

  const load = async () => {
    setLoading(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setLoading(false); return; }
    const res = await fetch('/api/admin/customers', {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    const data = await res.json();
    setCustomers(Array.isArray(data) ? data : []);
    setLoading(false);
  };

  const customerBookingsFor = c => {
    const invoiceIds = new Set((c.invoices || []).map(i => i.id));
    return bookings.filter(b => b.invoice_id && invoiceIds.has(b.invoice_id));
  };
  const eventStats = c => {
    const bks = customerBookingsFor(c);
    return {
      active:    bks.filter(b => ['confirmed', 'tentative', 'rescheduled'].includes(b.status)).length,
      completed: bks.filter(b => b.status === 'completed').length,
      cancelled: bks.filter(b => b.status === 'cancelled').length,
    };
  };

  const hasPastDue  = c => c.invoices?.some(i => i.status === 'past_due');
  const isAllLeads  = c => c.quotes?.length > 0 && c.quotes.every(q => q.status === 'lead');
  const pastDueBal = c =>
    c.invoices?.filter(i => i.status === 'past_due')
      .reduce((sum, i) => sum + parseFloat(i.total || 0), 0) ?? 0;

  const filtered = customers.filter(c => {
    if (statusFilter === 'current'  &&  hasPastDue(c)) return false;
    if (statusFilter === 'past_due' && !hasPastDue(c)) return false;
    if (!search) return true;
    const s = search.toLowerCase();
    return [c.name, c.first_name, c.last_name, c.email, c.phone].some(v => v?.toLowerCase().includes(s));
  });

  const sorted = [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'name_desc':   return (b.name || '').localeCompare(a.name || '');
      case 'quotes_desc': return (b.quotes?.length ?? 0) - (a.quotes?.length ?? 0);
      case 'quotes_asc':  return (a.quotes?.length ?? 0) - (b.quotes?.length ?? 0);
      default:            return (a.name || '').localeCompare(b.name || '');
    }
  });

  const emailDiscount = (c) => {
    const sub  = encodeURIComponent('A Special Offer Just for You — Fiesta Catering Co.');
    const body = encodeURIComponent(
      `Hi ${c.name},\n\n` +
      `Thank you for being a valued Fiesta Catering Co. customer! As a token of our appreciation, ` +
      `we'd like to offer you an exclusive discount on your next catering event.\n\n` +
      `Simply reply to this email or call us at (555) 123-4567 and mention this message to claim your discount.\n\n` +
      `We look forward to serving you again!\n\n` +
      `Warm regards,\nFiesta Catering Co.\n(555) 123-4567 · hello@fiestacatering.example · fiestacatering.example`
    );
    window.open(`mailto:${c.email || ''}?subject=${sub}&body=${body}`);
  };

  const emailReminder = (c) => {
    const bal  = pastDueBal(c).toFixed(2);
    const sub  = encodeURIComponent('Friendly Balance Reminder — Fiesta Catering Co.');
    const body = encodeURIComponent(
      `Hi ${c.name},\n\n` +
      `We hope this message finds you well. We wanted to send a friendly reminder that you have an ` +
      `outstanding balance of $${bal} with Fiesta Catering Co..\n\n` +
      `Please arrange payment at your earliest convenience. If payment has already been sent, ` +
      `please disregard this notice.\n\n` +
      `If you have any questions, please reach out at (555) 123-4567.\n\n` +
      `Thank you,\nFiesta Catering Co.\n(555) 123-4567 · hello@fiestacatering.example`
    );
    window.open(`mailto:${c.email || ''}?subject=${sub}&body=${body}`);
  };

  return (
    <div className="flex gap-6">
      {/* ── Customer list ──────────────────────────────────────────────────── */}
      <div className={`flex flex-col flex-1 min-w-0 ${selected ? 'hidden md:flex' : ''}`}>
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          <input
            type="text" placeholder="Search name, email, phone…"
            value={search} onChange={e => setSearch(e.target.value)}
            className="p-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c] flex-1 max-w-xs"
          />
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="p-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:border-[#ea580c]"
          >
            <option value="all">All Customers</option>
            <option value="current">Current</option>
            <option value="past_due">Past Due</option>
          </select>
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value)}
            className="p-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:border-[#ea580c]"
          >
            <option value="name_asc">Name A-Z</option>
            <option value="name_desc">Name Z-A</option>
            <option value="quotes_desc">Most Quotes</option>
            <option value="quotes_asc">Fewest Quotes</option>
          </select>
          <span className="text-xs text-gray-400">{filtered.length} customer{filtered.length !== 1 ? 's' : ''}</span>
          <button onClick={load} className="flex items-center gap-1.5 text-xs text-gray-500 border border-gray-200 px-3 py-2 rounded-lg hover:border-[#ea580c] hover:text-[#ea580c] transition">
            <IconRefresh /> Refresh
          </button>
          <button
            onClick={importFromSquare}
            disabled={importing}
            className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#1f140f] hover:bg-black px-3 py-2 rounded-lg transition disabled:opacity-50"
          >
            <IconImport /> {importing ? 'Importing…' : 'Import from Square'}
          </button>
        </div>

        {loading ? (
          <p className="text-center text-gray-400 py-16">Loading customers…</p>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-400">
            {search ? 'No customers match your search.' : 'No customers yet — they appear here automatically after a quote is submitted.'}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            {/* Mobile card list */}
            <div className="sm:hidden divide-y divide-gray-100">
              {sorted.map(c => (
                <div
                  key={c.id}
                  className={`p-4 active:bg-orange-50 transition cursor-pointer ${selected?.id === c.id ? 'bg-orange-50' : ''}`}
                  onClick={() => setSelected(c)}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="font-semibold text-gray-900 truncate">{c.name}</p>
                    {hasPastDue(c) ? (
                      <span className="shrink-0 bg-red-100 text-red-700 text-xs font-bold px-2.5 py-1 rounded-full">Past Due</span>
                    ) : isAllLeads(c) ? (
                      <span className="shrink-0 bg-gray-100 text-gray-500 text-xs font-bold px-2.5 py-1 rounded-full">Lead</span>
                    ) : (
                      <span className="shrink-0 bg-green-100 text-green-700 text-xs font-bold px-2.5 py-1 rounded-full">Current</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 truncate">{c.email || '—'}</p>
                  <div className="flex items-center justify-between mt-1">
                    <p className="text-xs text-gray-500">{c.phone || '—'}</p>
                    <p className="text-xs text-gray-700">{c.quotes?.length ?? 0} quote{(c.quotes?.length ?? 0) === 1 ? '' : 's'}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <table className="hidden sm:table w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  {['Customer', 'Email', 'Phone', 'Quotes', 'Status', ''].map(h => (
                    <th key={h} className="text-left p-4 font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sorted.map(c => (
                  <tr
                    key={c.id}
                    className={`hover:bg-orange-50 cursor-pointer transition ${selected?.id === c.id ? 'bg-orange-50' : ''}`}
                    onClick={() => setSelected(c)}
                  >
                    <td className="p-4 font-semibold text-gray-900">{c.name}</td>
                    <td className="p-4 text-gray-500 max-w-[180px] truncate">{c.email || '—'}</td>
                    <td className="p-4 text-gray-500 whitespace-nowrap">{c.phone || '—'}</td>
                    <td className="p-4 text-gray-700">{c.quotes?.length ?? 0}</td>
                    <td className="p-4">
                      {hasPastDue(c) ? (
                        <span className="bg-red-100 text-red-700 text-xs font-bold px-2.5 py-1 rounded-full">Past Due</span>
                      ) : isAllLeads(c) ? (
                        <span className="bg-gray-100 text-gray-500 text-xs font-bold px-2.5 py-1 rounded-full">Lead</span>
                      ) : (
                        <span className="bg-green-100 text-green-700 text-xs font-bold px-2.5 py-1 rounded-full">Current</span>
                      )}
                    </td>
                    <td className="p-4 text-gray-300">›</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Detail panel ───────────────────────────────────────────────────── */}
      {importToast && (
        <div className="fixed bottom-6 right-6 bg-green-700 text-white px-5 py-3 rounded-xl shadow-lg text-sm font-bold z-50 flex items-center gap-2">
          <IconCheck /> {importToast}
        </div>
      )}

      {/* Preview modal for quote/invoice click */}
      {previewItem && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4" onClick={() => setPreviewItem(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-gray-100 px-5 py-4 flex justify-between items-start rounded-t-2xl">
              <div>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{previewItem.type === 'quote' ? 'Quote Preview' : 'Invoice Preview'}</p>
                <h3 className="text-lg font-bold text-[#1f140f]">
                  {previewItem.type === 'quote' ? previewItem.data.quote_id : previewItem.data.invoice_number}
                </h3>
              </div>
              <button onClick={() => setPreviewItem(null)} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition mt-1">
                <IconX />
              </button>
            </div>
            <div className="p-5 space-y-3">
              {previewItem.type === 'quote' ? (
                <>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {previewItem.data.event_date && <div><p className="text-xs font-bold text-gray-400">Event Date</p><p>{previewItem.data.event_date}</p></div>}
                    {previewItem.data.guest_count && <div><p className="text-xs font-bold text-gray-400">Guests</p><p>{previewItem.data.guest_count}</p></div>}
                    {previewItem.data.package_name && <div><p className="text-xs font-bold text-gray-400">Package</p><p>{previewItem.data.package_name}{previewItem.data.package_price ? ` ($${previewItem.data.package_price}/guest)` : ''}</p></div>}
                    {previewItem.data.event_city && <div><p className="text-xs font-bold text-gray-400">City</p><p>{previewItem.data.event_city}</p></div>}
                  </div>
                  {[previewItem.data.meat_1, previewItem.data.meat_2, previewItem.data.meat_3, previewItem.data.meat_4].filter(m => m && m !== 'None').length > 0 && (
                    <div>
                      <p className="text-xs font-bold text-gray-400 mb-1">Proteins</p>
                      <p className="text-sm text-gray-700">{[previewItem.data.meat_1, previewItem.data.meat_2, previewItem.data.meat_3, previewItem.data.meat_4].filter(m => m && m !== 'None').join(', ')}</p>
                    </div>
                  )}
                  <div className="border-t border-gray-100 pt-3 space-y-1 text-sm">
                    <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>${parseFloat(previewItem.data.subtotal || 0).toFixed(2)}</span></div>
                    <div className="flex justify-between text-gray-600"><span>Est. Tax</span><span>${parseFloat(previewItem.data.tax || 0).toFixed(2)}</span></div>
                    <div className="flex justify-between font-bold text-[#ea580c]"><span>Total</span><span>${parseFloat(previewItem.data.total || 0).toFixed(2)}</span></div>
                  </div>
                  <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${QUOTE_COLORS[previewItem.data.status] || 'bg-gray-100 text-gray-600'}`}>{previewItem.data.status}</span>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {previewItem.data.due_date && <div><p className="text-xs font-bold text-gray-400">Due Date</p><p>{previewItem.data.due_date}</p></div>}
                    {previewItem.data.event_date && <div><p className="text-xs font-bold text-gray-400">Event Date</p><p>{previewItem.data.event_date}</p></div>}
                  </div>
                  {previewItem.data.line_items?.length > 0 && (
                    <div>
                      <p className="text-xs font-bold text-gray-400 mb-2">Line Items</p>
                      <div className="space-y-1">
                        {previewItem.data.line_items.map((item, i) => (
                          <div key={i} className="flex justify-between text-xs text-gray-700">
                            <span>{item.description}{item.qty > 1 ? ` x${item.qty}` : ''}</span>
                            <span>${parseFloat((item.qty || 0) * (item.unit_price || 0)).toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="border-t border-gray-100 pt-3 space-y-1 text-sm">
                    <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>${parseFloat(previewItem.data.subtotal || 0).toFixed(2)}</span></div>
                    {parseFloat(previewItem.data.discount_amount || 0) > 0 && (
                      <div className="flex justify-between text-green-700"><span>Discount</span><span>-${parseFloat(previewItem.data.discount_amount).toFixed(2)}</span></div>
                    )}
                    <div className="flex justify-between text-gray-600"><span>Tax</span><span>${parseFloat(previewItem.data.tax_amount || 0).toFixed(2)}</span></div>
                    <div className="flex justify-between font-bold text-[#ea580c]"><span>Total Due</span><span>${parseFloat(previewItem.data.total || 0).toFixed(2)}</span></div>
                  </div>
                  <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${INV_COLORS[previewItem.data.status] || 'bg-gray-100 text-gray-600'}`}>{(previewItem.data.status || 'draft').replace('_', ' ')}</span>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {selected && (
        <div className="w-full md:w-96 shrink-0 bg-white rounded-xl border border-gray-200 shadow-sm overflow-y-auto max-h-[calc(100vh-220px)]">
          {/* Header */}
          <div className="sticky top-0 bg-white border-b border-gray-100 px-5 py-4 flex items-start justify-between z-10">
            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">Customer</p>
              <h3 className="text-lg font-bold text-[#1f140f] leading-tight">{selected.name}</h3>
              {selected.email && <p className="text-sm text-gray-500 mt-0.5">{selected.email}</p>}
              {selected.phone && <p className="text-sm text-gray-500">{selected.phone}</p>}
              <p className="text-xs text-gray-400 mt-1">
                Customer since {new Date(selected.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
              </p>
            </div>
            <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition mt-1"><IconX /></button>
          </div>

          <div className="p-5 space-y-5">
            {/* Action buttons */}
            <div className="flex flex-col sm:flex-row gap-2">
              {selected.email && (
                <button
                  onClick={() => emailDiscount(selected)}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-[#ea580c] text-white text-sm font-semibold py-2 px-3 rounded-lg hover:bg-[#c2410c] transition"
                >
                  <IconMail cls="w-3.5 h-3.5" /> Email
                </button>
              )}
              {hasPastDue(selected) && selected.email && (
                <button
                  onClick={() => emailReminder(selected)}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-red-600 text-white text-sm font-semibold py-2 px-3 rounded-lg hover:bg-red-700 transition"
                >
                  <IconWarning cls="w-3.5 h-3.5" /> Balance Reminder
                </button>
              )}
            </div>

            {/* Event totals */}
            {(() => {
              const stats = eventStats(selected);
              return (
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 text-center">
                    <p className="text-lg font-bold text-blue-700">{stats.active}</p>
                    <p className="text-[10px] font-bold text-blue-500 uppercase tracking-wide">Active</p>
                  </div>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-center">
                    <p className="text-lg font-bold text-gray-700">{stats.completed}</p>
                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Completed</p>
                  </div>
                  <div className="bg-red-50 border border-red-100 rounded-lg px-3 py-2 text-center">
                    <p className="text-lg font-bold text-red-700">{stats.cancelled}</p>
                    <p className="text-[10px] font-bold text-red-500 uppercase tracking-wide">Cancelled</p>
                  </div>
                </div>
              );
            })()}

            {/* Past-due balance callout */}
            {hasPastDue(selected) && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm">
                <span className="font-bold text-red-700">Outstanding balance: ${pastDueBal(selected).toFixed(2)}</span>
                <span className="text-red-500 text-xs ml-2">(past due invoices)</span>
              </div>
            )}

            {/* Quotes */}
            <section>
              <button
                onClick={() => setExpanded(e => ({ ...e, quotes: !e.quotes }))}
                className="w-full flex items-center justify-between mb-2 group"
              >
                <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest group-hover:text-gray-600 transition">
                  Quotes ({selected.quotes?.length ?? 0})
                </h4>
                <span className="text-gray-400 group-hover:text-gray-600 transition"><IconChevron open={expanded.quotes} /></span>
              </button>
              {expanded.quotes && (!selected.quotes?.length ? (
                <p className="text-xs text-gray-400 italic">No quotes yet.</p>
              ) : (
                <div className="space-y-2">
                  {[...selected.quotes].sort((a, b) => b.created_at?.localeCompare(a.created_at)).map(q => (
                    <div
                      key={q.id}
                      className="flex justify-between items-center text-xs bg-gray-50 rounded-lg px-3 py-2.5 cursor-pointer hover:bg-orange-50 border border-transparent hover:border-orange-200 transition"
                      onClick={() => setPreviewItem({ type: 'quote', data: q })}
                    >
                      <div>
                        <span className="font-mono font-bold text-gray-700">{q.quote_id}</span>
                        <span className="text-gray-400 ml-2">{q.event_date}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-800">${parseFloat(q.total || 0).toFixed(2)}</span>
                        <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] capitalize ${QUOTE_COLORS[q.status] || 'bg-gray-100 text-gray-600'}`}>
                          {q.status}
                        </span>
                        {onOpenQuote && (
                          <button
                            onClick={e => { e.stopPropagation(); onOpenQuote(q); }}
                            title="Open in Quotes"
                            className="text-[#ea580c] hover:text-[#c2410c] transition p-0.5"
                          >
                            <IconOpen />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </section>

            {/* Invoices */}
            <section>
              <button
                onClick={() => setExpanded(e => ({ ...e, invoices: !e.invoices }))}
                className="w-full flex items-center justify-between mb-2 group"
              >
                <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest group-hover:text-gray-600 transition">
                  Invoices ({selected.invoices?.length ?? 0})
                </h4>
                <span className="text-gray-400 group-hover:text-gray-600 transition"><IconChevron open={expanded.invoices} /></span>
              </button>
              {expanded.invoices && (!selected.invoices?.length ? (
                <p className="text-xs text-gray-400 italic">No invoices yet.</p>
              ) : (
                <div className="space-y-2">
                  {[...selected.invoices].sort((a, b) => b.created_at?.localeCompare(a.created_at)).map(inv => (
                    <div
                      key={inv.id}
                      className={`flex justify-between items-center text-xs rounded-lg px-3 py-2.5 cursor-pointer hover:bg-orange-50 border transition ${inv.status === 'past_due' ? 'bg-red-50 border-red-100 hover:border-orange-200' : 'bg-gray-50 border-transparent hover:border-orange-200'}`}
                      onClick={() => setPreviewItem({ type: 'invoice', data: inv })}
                    >
                      <div>
                        <span className="font-mono font-bold text-gray-700">{inv.invoice_number}</span>
                        {inv.due_date && <span className="text-gray-400 ml-2">Due {inv.due_date}</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`font-semibold ${inv.status === 'past_due' ? 'text-red-700' : 'text-gray-800'}`}>
                          ${parseFloat(inv.total || 0).toFixed(2)}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${INV_COLORS[inv.status] || 'bg-gray-100 text-gray-600'}`}>
                          {(inv.status || 'draft').replace('_', ' ')}
                        </span>
                        {onOpenInvoice && (
                          <button
                            onClick={e => { e.stopPropagation(); onOpenInvoice(inv); }}
                            title="Open in Invoices"
                            className="text-[#ea580c] hover:text-[#c2410c] transition p-0.5"
                          >
                            <IconOpen />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </section>

            {/* Events / Bookings — only cancelled and rescheduled */}
            {(() => {
              const customerBookings = customerBookingsFor(selected)
                .filter(b => ['cancelled', 'rescheduled'].includes(b.status))
                .sort((a, b) => b.event_date?.localeCompare(a.event_date));
              if (customerBookings.length === 0) return null;
              return (
                <section>
                  <button
                    onClick={() => setExpanded(e => ({ ...e, events: !e.events }))}
                    className="w-full flex items-center justify-between mb-2 group"
                  >
                    <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest group-hover:text-gray-600 transition">
                      Cancelled / Rescheduled ({customerBookings.length})
                    </h4>
                    <span className="text-gray-400 group-hover:text-gray-600 transition"><IconChevron open={expanded.events} /></span>
                  </button>
                  {expanded.events && (
                    <div className="space-y-2">
                      {customerBookings.map(b => (
                        <div key={b.id} className="flex justify-between items-center text-xs bg-gray-50 rounded-lg px-3 py-2.5 border border-transparent">
                          <div>
                            <span className="font-semibold text-gray-800">{b.event_date}</span>
                            {b.event_time && <span className="text-gray-400 ml-2">{format12h(b.event_time)}</span>}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] capitalize ${BOOKING_STATUS_BADGE[b.status] || 'bg-gray-100 text-gray-600'}`}>
                              {b.status}
                            </span>
                            {onOpenEvent && (
                              <button
                                onClick={() => onOpenEvent(b)}
                                title="Open in Events"
                                className="text-[#ea580c] hover:text-[#c2410c] transition p-0.5"
                              >
                                <IconOpen />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
