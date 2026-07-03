'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { computeWindow, parsePreferredTime } from '@/lib/eventWindow';

// ── Icons ─────────────────────────────────────────────────────────────────────
function IconRefresh({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>;
}
function IconSync({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 014-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 01-4 4H3"/></svg>;
}
function IconCash({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><line x1="6" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="18" y2="12"/></svg>;
}
function IconX({cls='w-5 h-5'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
}
function IconXSm() {
  return <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
}
function IconDownload({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>;
}
function IconMail({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="2,7 12,13 22,7"/></svg>;
}
function IconUpload({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M16 12l-4-4-4 4M12 8v8"/></svg>;
}
function IconLink({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></svg>;
}
function IconCopy({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>;
}
function IconWarning({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01"/></svg>;
}
function IconCheck({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>;
}
function IconArchive({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function addMinutes(timeStr, minutes) {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':').map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function timeToMins(t) {
  if (!t) return -1;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function format12h(t) {
  if (!t) return '—';
  const [hh, mm] = t.split(':').map(Number);
  return `${(hh % 12) || 12}:${String(mm).padStart(2, '0')} ${hh >= 12 ? 'PM' : 'AM'}`;
}

// Each protein selection (meat_1-4) becomes its own qty=guest_count line item.
// A field like "Al Pastor (x4)" expands into 4 separate lines. If the total
// number of selections across all fields exceeds 3, a single surcharge line
// is appended (mirrors calcMeatSurcharge's totalBasic > 3 threshold in app/page.js).
function buildProteinLines(q, menuItems) {
  const lines = [];
  let totalSelections = 0;
  [q.meat_1, q.meat_2, q.meat_3, q.meat_4].forEach(field => {
    if (!field || field === 'None') return;
    const match = field.match(/^(.*?)(?:\s*\(x(\d+)\))?$/);
    const name = (match ? match[1] : field).trim();
    const count = match && match[2] ? parseInt(match[2], 10) : 1;
    const mi = menuItems.find(m => m.label.toLowerCase() === name.toLowerCase());
    const unitPrice = (mi && mi.price > 0) ? String(mi.price) : '0.00';
    for (let i = 0; i < count; i++) {
      lines.push({ description: name, qty: q.guest_count, unit_price: unitPrice });
    }
    totalSelections += count;
  });
  if (totalSelections > 3) {
    lines.push({
      description: '4th Protein Surcharge',
      qty: q.guest_count,
      unit_price: '1.00',
    });
  }
  return lines;
}

// Guac/hotdogs/elotes/esquites/aguas line items, plus the travel fee (read from the quote's
// server-computed travel_fee_estimate) as its own line — so the invoice's existing tax math
// (which taxes the sum of all line items) taxes it automatically, and it's never silently
// dropped between quote and invoice.
// Add-on prices always come from the DB (ingredients table, via menuItems) — never hardcoded.
// dbName is the ingredients.name value used to look up the price; description is the friendlier
// label shown on the invoice, which can differ from the DB name.
const ADDON_PRICE_FALLBACKS = {
  'Fresh Guacamole': '2.00',
  'LA Street Dogs':  '8.00',
  'Elotes':          '5.00',
  'Esquites':        '6.00',
  'Aguas Frescas':   '75.00',
};

function addonPrice(menuItems, dbName) {
  const mi = menuItems.find(m => m.label === dbName);
  return (mi && mi.price > 0) ? String(mi.price) : ADDON_PRICE_FALLBACKS[dbName];
}

function buildAddonAndFeeLines(q, menuItems) {
  const lines = [];
  if (q.guac)     lines.push({ description: 'Guacamole',      qty: q.guest_count, unit_price: addonPrice(menuItems, 'Fresh Guacamole') });
  if (q.hotdogs)  lines.push({ description: 'LA Street Dogs', qty: q.guest_count, unit_price: addonPrice(menuItems, 'LA Street Dogs') });
  if (q.elotes)   lines.push({ description: 'Elotes',          qty: q.guest_count, unit_price: addonPrice(menuItems, 'Elotes') });
  if (q.esquites) lines.push({ description: 'Esquites',        qty: q.guest_count, unit_price: addonPrice(menuItems, 'Esquites') });
  if (q.aguas_qty > 0) {
    // Flat per-jug price.
    lines.push({ description: 'Aguas Frescas', qty: q.aguas_qty, unit_price: addonPrice(menuItems, 'Aguas Frescas') });
  }
  if (q.travel_fee_estimate != null) {
    lines.push({ description: 'Travel Fee', qty: 1, unit_price: String(q.travel_fee_estimate) });
  }
  return lines;
}

const STATUS_COLORS = {
  draft:        'bg-gray-100 text-gray-600',
  sent:         'bg-blue-100 text-blue-700',
  invoice_sent: 'bg-indigo-100 text-indigo-700',
  confirmed:    'bg-green-200 text-green-800',
  paid:         'bg-green-100 text-green-700',
  completed:    'bg-gray-200 text-gray-700',
  past_due:     'bg-red-100 text-red-700',
};

const EMPTY_ITEM = { description: '', qty: 1, unit_price: '' };

// ── Line-item combobox ─────────────────────────────────────────────────────────
function LineItemCombobox({ value, onChange, onSelect, menuItems }) {
  const [open, setOpen]   = useState(false);
  const [query, setQuery] = useState(value);
  const ref               = useRef(null);

  useEffect(() => { setQuery(value); }, [value]);

  const filtered = query.trim().length === 0
    ? menuItems
    : menuItems.filter(m => m.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="relative" ref={ref}>
      <input
        className="w-full p-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]"
        placeholder="Description"
        value={query}
        onChange={e => { setQuery(e.target.value); onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && filtered.length > 0 && (
        <div className="absolute top-full left-0 z-30 mt-0.5 w-72 max-w-[calc(100vw-2rem)] bg-white border border-gray-200 rounded-xl shadow-xl max-h-52 overflow-y-auto">
          {filtered.map(item => (
            <div
              key={item.label}
              className="flex justify-between items-center px-3 py-2 hover:bg-orange-50 cursor-pointer text-sm"
              onMouseDown={() => { onSelect(item); setQuery(item.label); setOpen(false); }}
            >
              <span className="font-medium text-gray-800">{item.label}</span>
              {item.price != null && (
                <span className="text-xs text-gray-400 ml-2 shrink-0">${Number(item.price).toFixed(2)}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Post-Square success modal ──────────────────────────────────────────────────
function SquareSuccessModal({ inv, onDownloadPDF, onEmailCustomer, onClose }) {
  useEffect(() => {
    if (inv.square_payment_url) window.open(inv.square_payment_url, '_blank');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-8 text-center">
        <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <IconCheck cls="w-8 h-8 text-green-600" />
        </div>
        <h3 className="text-xl font-bold text-[#1f140f] mb-1">Invoice sent via Square!</h3>
        <p className="text-sm text-gray-500 mb-6">
          {inv.customers?.name} will receive the payment link by email.
        </p>
        <div className="flex flex-col gap-2">
          {inv.square_payment_url && (
            <a
              href={inv.square_payment_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 bg-[#1f140f] text-white font-semibold py-2.5 px-4 rounded-xl hover:bg-black transition text-sm"
            >
              <IconLink /> Pay via Card
            </a>
          )}
          <button
            onClick={() => onDownloadPDF(inv)}
            className="flex items-center justify-center gap-2 border border-gray-300 text-gray-700 font-semibold py-2.5 px-4 rounded-xl hover:bg-gray-50 transition text-sm"
          >
            <IconDownload /> Download PDF
          </button>
          {inv.customers?.email && (
            <button
              onClick={() => { onEmailCustomer(inv); }}
              className="flex items-center justify-center gap-2 bg-blue-600 text-white font-semibold py-2.5 px-4 rounded-xl hover:bg-blue-700 transition text-sm"
            >
              <IconMail /> Email Customer
            </button>
          )}
          <button
            onClick={onClose}
            className="text-sm text-gray-400 hover:text-gray-600 mt-1 transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Record external (cash/Zelle/Venmo/check) payment modal ──────────────────────
// Remaining balance shown here is from our last-synced DB state — a hint, not the
// authority. The server re-reads the live Square invoice and is the real check.
const RECORD_PAYMENT_METHOD_FROM_INVOICE = { zelle: 'Zelle', venmo: 'Venmo', cash: 'Cash', check: 'Check' };

function RecordPaymentModal({ inv, onClose, onRecorded, getToken, showToast }) {
  const [amount, setAmount]         = useState('');
  // Defaults to match the invoice's chosen payment method, when it's a manual one — the
  // most likely actual method to be recorded. Falls back to Cash for credit_card/unset
  // (card payments sync in automatically from Square and are never recorded here).
  const [method, setMethod]         = useState(RECORD_PAYMENT_METHOD_FROM_INVOICE[inv.payment_method] || 'Cash');
  const [note, setNote]             = useState('');
  const [date, setDate]             = useState(new Date().toISOString().split('T')[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]           = useState('');

  const paidSoFar = (inv.invoice_payments || []).reduce((s, p) => s + parseFloat(p.amount || 0), 0);
  const remaining  = Math.max(0, parseFloat(inv.total || 0) - paidSoFar);

  const submit = async () => {
    setError('');
    const amountNum = parseFloat(amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) { setError('Enter a valid amount.'); return; }
    if (amountNum > remaining + 0.005) { setError(`Amount cannot exceed the remaining balance of $${remaining.toFixed(2)}.`); return; }
    if (!note.trim()) { setError('Note is required.'); return; }

    setSubmitting(true);
    try {
      const token = await getToken();
      const res = await fetch('/api/admin/invoices/record-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id: inv.id, amount: amountNum, method, note: note.trim(), date }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Failed to record payment.'); setSubmitting(false); return; }
      showToast(`Recorded $${amountNum.toFixed(2)} (${method}) — ${data.fully_paid ? 'invoice fully paid' : `$${data.remaining_balance.toFixed(2)} remaining`}.`);
      await onRecorded();
    } catch (e) {
      setError('Failed to record payment: ' + e.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6" onClick={e => e.stopPropagation()}>
        <h3 className="text-lg font-bold text-[#1f140f] mb-1">Record Payment</h3>
        <p className="text-xs text-gray-400 mb-4">{inv.invoice_number} · Remaining: ${remaining.toFixed(2)}</p>

        <label className="text-xs font-bold text-gray-500 block mb-1">Amount</label>
        <input
          type="number" min="0" step="0.01" placeholder="0.00"
          value={amount}
          onChange={e => { setAmount(e.target.value); setError(''); }}
          className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c] mb-3"
        />

        <label className="text-xs font-bold text-gray-500 block mb-1">Method</label>
        <select
          value={method}
          onChange={e => setMethod(e.target.value)}
          className="w-full p-3 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:border-[#ea580c] mb-3"
        >
          <option value="Cash">Cash</option>
          <option value="Zelle">Zelle</option>
          <option value="Venmo">Venmo</option>
          <option value="Check">Check</option>
        </select>

        <label className="text-xs font-bold text-gray-500 block mb-1">Date</label>
        <input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c] mb-3"
        />

        <label className="text-xs font-bold text-gray-500 block mb-1">Note</label>
        <input
          type="text" placeholder={`e.g. ${method} 06/19/26`}
          value={note}
          onChange={e => { setNote(e.target.value); setError(''); }}
          className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c] mb-3"
        />

        {error && <p className="text-xs text-red-500 font-bold mb-3">{error}</p>}

        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg font-semibold text-sm hover:bg-gray-50 transition">Cancel</button>
          <button onClick={submit} disabled={submitting} className="flex-1 px-4 py-2.5 bg-[#ea580c] text-white rounded-lg font-semibold text-sm hover:bg-[#c2410c] transition disabled:opacity-50">
            {submitting ? 'Recording…' : 'Record Payment'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function InvoicesTab({ quotes = [], prefillQuote, onClearPrefill, bookings = [], setBookings, onScheduleAndNavigate, jumpToInvoiceId, onClearJumpToInvoiceId, onDismissOrderRequest }) {
  const [invoices, setInvoices]       = useState([]);
  const [customers, setCustomers]     = useState([]);
  const [menuItems, setMenuItems]     = useState([]);
  const [loading, setLoading]         = useState(true);
  const [showBuilder, setShowBuilder] = useState(false);
  const [editingId, setEditingId]     = useState(null);
  const [saving, setSaving]           = useState(false);
  const [toast, setToast]             = useState('');
  const [squareSending, setSquareSending]       = useState(null);
  const [emailSending, setEmailSending]         = useState(null);
  const [squareSuccessInv, setSquareSuccessInv] = useState(null);
  const [copied, setCopied]                     = useState(null);
  const [syncing, setSyncing]                   = useState(false);
  const lastSyncRef                              = useRef(0);
  const SYNC_DEBOUNCE_MS                         = 30000;
  const [depositError, setDepositError]         = useState('');
  const [recordPaymentInv, setRecordPaymentInv] = useState(null);

  // Invoice list filters
  const [listStatus, setListStatus] = useState('all');
  const [listFrom, setListFrom]     = useState('');
  const [listTo, setListTo]         = useState('');

  const emptyForm = {
    customer_id:     '',
    quote_id:        '',
    invoice_title:   '',
    line_items:      [{ ...EMPTY_ITEM }],
    tax_rate:        '7.75',
    due_date:        '',
    event_date:      '',
    event_time:      '',
    event_end_time:  '',
    event_address:   '',
    comments:        '',
    discount_type:   'flat',
    discount_value:  '',
    deposit_amount:  '100',
    // A brand-new invoice with no linked quote predates the concept of a chosen method —
    // 'credit_card' preserves the exact single-path (Square) behavior this app always had.
    payment_method:  'credit_card',
  };

  const PAYMENT_METHODS = [
    { value: 'credit_card', label: 'Credit Card' },
    { value: 'zelle',       label: 'Zelle' },
    { value: 'venmo',       label: 'Venmo' },
    { value: 'cash',        label: 'Cash' },
    { value: 'check',       label: 'Check' },
  ];
  const INVOICE_METHOD_LABEL = { credit_card: 'Credit Card', zelle: 'Zelle', venmo: 'Venmo', cash: 'Cash', check: 'Check' };
  const [form, setForm] = useState(emptyForm);

  // Financials
  const subtotal      = form.line_items.reduce((s, i) => s + parseFloat(i.qty || 0) * parseFloat(i.unit_price || 0), 0);
  const discountAmt   = form.discount_type === 'percent'
    ? subtotal * (parseFloat(form.discount_value) || 0) / 100
    : Math.min(subtotal, parseFloat(form.discount_value) || 0);
  const discountedSub = Math.max(0, subtotal - discountAmt);
  const taxAmount     = discountedSub * (parseFloat(form.tax_rate) || 0) / 100;
  const grandTotal    = discountedSub + taxAmount;

  useEffect(() => { loadInvoices(); loadCustomers(); loadMenuItems(); syncFromSquare({ silent: true }); }, []);

  // Realtime: invoices UPDATE — status changes (e.g. webhook marks paid/confirmed) appear
  // live without a manual refresh. payload.new only carries invoices-table columns, so
  // merging preserves the nested customers(...) relation already in state.
  useEffect(() => {
    if (!supabase) return;
    const ch = supabase
      .channel('admin-invoices-rt')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'invoices' }, payload => {
        setInvoices(prev => prev.map(inv => inv.id === payload.new.id ? { ...inv, ...payload.new } : inv));
      })
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, []);

  // Jump to invoice from external tab (e.g. Customers tab)
  useEffect(() => {
    if (!jumpToInvoiceId || invoices.length === 0) return;
    const inv = invoices.find(i => i.id === jumpToInvoiceId);
    if (inv) { openEdit(inv); onClearJumpToInvoiceId?.(); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpToInvoiceId, invoices]);

  // Prefill from quote once customers and menuItems are both loaded
  useEffect(() => {
    if (!prefillQuote || customers.length === 0 || menuItems.length === 0) return;
    const q = prefillQuote;
    const lines = [
      { description: q.package_name, qty: q.guest_count, unit_price: String(q.package_price) },
      ...buildProteinLines(q, menuItems),
      ...buildAddonAndFeeLines(q, menuItems),
    ];
    const eventTime = parsePreferredTime(q.preferred_time);
    const eventEndTime = eventTime ? addMinutes(eventTime, computeWindow(q.guest_count).totalMins) : '';
    setForm({
      ...emptyForm,
      customer_id:     q.customer_id || '',
      quote_id:        q.id          || '',
      line_items:      lines,
      event_date:      q.event_date  || '',
      event_time:      eventTime,
      event_end_time:  eventEndTime,
      event_address:   q.event_address || '',
      tax_rate:        '7.75',
      // Defaults to whatever the customer chose on step 4 of the quote — the owner can still
      // override it on the form before sending.
      payment_method:  q.payment_method || 'credit_card',
    });
    setEditingId(null);
    setShowBuilder(true);
    onClearPrefill?.();
    setTimeout(() => document.getElementById('invoice-builder')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillQuote, customers, menuItems]);

  const getToken = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token;
  };

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const loadInvoices = async () => {
    setLoading(true);
    const token = await getToken();
    const res = await fetch('/api/admin/invoices', { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    setInvoices(Array.isArray(data) ? data : []);
    setLoading(false);
  };

  // Pull-based replacement for the (unreliable) Square webhook. Reads real status/payment
  // totals from Square and corrects our DB — never pushes anything to Square. Debounced to
  // at most once per 30s regardless of trigger (mount, Refresh click, or this button) so it
  // can run silently on every tab load without hammering Square.
  const syncFromSquare = async ({ silent = false } = {}) => {
    const now = Date.now();
    if (now - lastSyncRef.current < SYNC_DEBOUNCE_MS) {
      if (!silent) await loadInvoices();
      return;
    }
    lastSyncRef.current = now;
    if (!silent) setSyncing(true);
    try {
      const token = await getToken();
      const res = await fetch('/api/admin/invoices/sync-from-square', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      await loadInvoices();
      if (!silent) {
        if (res.ok) showToast(`Synced — ${data.updated} invoice${data.updated === 1 ? '' : 's'} updated.`);
        else showToast(`Sync failed: ${data.error || 'unknown error'}`);
      }
    } catch (e) {
      if (!silent) showToast('Sync failed: ' + e.message);
    }
    if (!silent) setSyncing(false);
  };

  const PAYMENT_METHOD_LABEL = { card_square: 'Card (Square)', cash: 'Cash', zelle: 'Zelle', venmo: 'Venmo', check: 'Check' };

  const exportPaymentsCSV = () => {
    const headers = ['Invoice #', 'Customer', 'Payment Amount', 'Method', 'Date', 'Note', 'Invoice Total', 'Remaining Balance'];
    const rows = [];
    for (const inv of invoices) {
      const payments = inv.invoice_payments || [];
      if (payments.length === 0) continue;
      const paidSoFar  = payments.reduce((s, p) => s + parseFloat(p.amount || 0), 0);
      const remaining  = Math.max(0, parseFloat(inv.total || 0) - paidSoFar);
      for (const p of [...payments].sort((a, b) => new Date(a.paid_at) - new Date(b.paid_at))) {
        rows.push([
          inv.invoice_number,
          inv.customers?.name || '',
          parseFloat(p.amount || 0).toFixed(2),
          PAYMENT_METHOD_LABEL[p.method] || p.method,
          new Date(p.paid_at).toLocaleDateString(),
          p.note || '',
          parseFloat(inv.total || 0).toFixed(2),
          remaining.toFixed(2),
        ]);
      }
    }
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fiesta-catering-payments-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  };

  const loadCustomers = async () => {
    const token = await getToken();
    const res = await fetch('/api/admin/customers', { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    setCustomers(Array.isArray(data) ? data : []);
  };

  const loadMenuItems = async () => {
    const { data } = await supabase.from('ingredients').select('name, category, surcharge').order('category').order('display_order');
    const ingredientItems = (data || []).map(i => ({ label: i.name, price: Number(i.surcharge) }));
    // Package prices live in app_settings (not a DB table) — fallback matches today's values
    // in case the settings fetch fails.
    let packagePrices = { basic: 14, complete: 15, supreme: 16 };
    try {
      const token = await getToken();
      if (token) {
        const res = await fetch('/api/admin/settings', { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) {
          const d = await res.json();
          packagePrices = {
            basic:    d.package_price_basic    != null ? Number(d.package_price_basic)    : packagePrices.basic,
            complete: d.package_price_complete != null ? Number(d.package_price_complete) : packagePrices.complete,
            supreme:  d.package_price_supreme  != null ? Number(d.package_price_supreme)  : packagePrices.supreme,
          };
        }
      }
    } catch {}
    const packageItems = [
      { label: 'Basic Package',    price: packagePrices.basic },
      { label: 'Complete Package', price: packagePrices.complete },
      { label: 'Supreme Package',  price: packagePrices.supreme },
    ];
    setMenuItems([...packageItems, ...ingredientItems]);
  };

  const openNew = () => {
    setForm({ ...emptyForm, line_items: [{ ...EMPTY_ITEM }] });
    setDepositError('');
    setEditingId(null);
    setShowBuilder(true);
    setTimeout(() => document.getElementById('invoice-builder')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  const openEdit = (inv) => {
    setForm({
      customer_id:    inv.customer_id    || '',
      quote_id:       inv.quote_id       || '',
      invoice_title:  inv.invoice_title  || '',
      line_items:     inv.line_items?.length ? inv.line_items.map(i => ({ ...i })) : [{ ...EMPTY_ITEM }],
      tax_rate:       String(inv.tax_rate ?? 7.75),
      due_date:       inv.due_date       || '',
      event_date:     inv.event_date     || '',
      event_time:     inv.event_time     || '',
      event_end_time: (inv.event_time && inv.duration_minutes)
        ? addMinutes(inv.event_time, inv.duration_minutes)
        : '',
      event_address:  inv.event_address  || '',
      comments:       inv.comments       || '',
      discount_type:  inv.discount_type  || 'flat',
      discount_value: String(inv.discount_value || ''),
      // null (older invoices predate this field) stays an empty string here, not '100' —
      // editing and re-saving an old invoice without touching this must not silently turn
      // its implicit $100 default into an explicit stored value.
      deposit_amount: inv.deposit_amount != null ? String(inv.deposit_amount) : '',
      // payment_method is nullable (older invoices predate it). If it already has a
      // square_invoice_id, we know for a fact it went through the card path — infer that
      // for display, but never silently persist the inference unless actually saved.
      // Otherwise (a never-sent legacy draft) leave it blank so a method must be chosen.
      payment_method: inv.payment_method || (inv.square_invoice_id ? 'credit_card' : ''),
    });
    setDepositError('');
    setEditingId(inv.id);
    setShowBuilder(true);
    setTimeout(() => document.getElementById('invoice-builder')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  const buildFromQuote = (q) => {
    const lines = [
      { description: q.package_name, qty: q.guest_count, unit_price: String(q.package_price) },
      ...buildProteinLines(q, menuItems),
      ...buildAddonAndFeeLines(q, menuItems),
    ];
    const eventTime = parsePreferredTime(q.preferred_time);
    const eventEndTime = eventTime ? addMinutes(eventTime, computeWindow(q.guest_count).totalMins) : '';
    setForm({
      ...emptyForm,
      customer_id:    q.customer_id || '',
      quote_id:       q.id || '',
      line_items:     lines,
      event_date:     q.event_date || '',
      event_time:     eventTime,
      event_end_time: eventEndTime,
      event_address:  q.event_address || '',
      tax_rate:       '7.75',
    });
    setEditingId(null);
    setShowBuilder(true);
    setTimeout(() => document.getElementById('invoice-builder')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  const saveInvoice = async (status = 'draft') => {
    if (!form.customer_id) { alert('Please select a customer.'); return; }
    if (form.line_items.some(i => !String(i.description).trim())) {
      alert('All line items need a description.'); return;
    }
    if (form.event_date && form.event_date < new Date().toISOString().split('T')[0]) {
      alert('Event date cannot be in the past.'); return;
    }
    setDepositError('');
    const depositRaw = String(form.deposit_amount ?? '').trim();
    let depositToSave = null;
    // Orders at/under $100 always go out as a single full-balance request (no deposit can
    // leave a positive remaining balance per Square's rule) — skip validation entirely so
    // the untouched $100 default on a small invoice never blocks saving.
    if (depositRaw !== '' && grandTotal > 100) {
      const depositNum = parseFloat(depositRaw);
      if (!Number.isFinite(depositNum) || depositNum < 100) {
        setDepositError('Deposit must be at least $100.');
        return;
      }
      if (depositNum >= grandTotal) {
        setDepositError('Deposit must be less than the invoice total.');
        return;
      }
      depositToSave = depositNum;
    }
    setSaving(true);
    const token = await getToken();
    const payload = {
      customer_id:     form.customer_id,
      quote_id:        form.quote_id    || null,
      invoice_title:   form.invoice_title || null,
      payment_method:  form.payment_method || null,
      line_items:      form.line_items.map(i => ({
        description: String(i.description).trim(),
        qty:         parseFloat(i.qty)        || 0,
        unit_price:  parseFloat(i.unit_price) || 0,
      })),
      subtotal:        parseFloat(subtotal.toFixed(2)),
      discount_type:   form.discount_type,
      discount_value:  parseFloat(form.discount_value) || 0,
      discount_amount: parseFloat(discountAmt.toFixed(2)),
      deposit_amount:  depositToSave,
      tax_rate:        parseFloat(form.tax_rate) || 7.75,
      tax_amount:      parseFloat(taxAmount.toFixed(2)),
      total:           parseFloat(grandTotal.toFixed(2)),
      status,
      due_date:        form.due_date   || null,
      event_date:      form.event_date || null,
      event_time:      form.event_time || null,
      event_address:   form.event_address || null,
      duration_minutes: (() => {
        if (form.event_time && form.event_end_time) {
          const diff = timeToMins(form.event_end_time) - timeToMins(form.event_time);
          if (diff > 0) return diff;
        }
        return 180;
      })(),
      comments:        form.comments   || null,
    };

    const res = await fetch('/api/admin/invoices', {
      method:  editingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify(editingId ? { id: editingId, ...payload } : payload),
    });

    if (!res.ok) { const err = await res.json(); alert(err.error || 'Save failed.'); setSaving(false); return; }
    const saved = await res.json();
    if (editingId) {
      setInvoices(prev => prev.map(i => i.id === saved.id ? saved : i));
      showToast('Invoice updated.');
    } else {
      setInvoices(prev => [saved, ...prev]);
      showToast(`Invoice ${saved.invoice_number} created.`);
    }
    setShowBuilder(false);
    setEditingId(null);
    setSaving(false);
  };

  const archiveInvoice = async (id) => {
    const inv = invoices.find(i => i.id === id);
    if (inv?.square_invoice_id && !['paid', 'completed'].includes(inv.status)) {
      alert("This invoice has an open balance on Square and can't be archived until it's paid in full.");
      return;
    }
    const token = await getToken();
    const res = await fetch('/api/admin/invoices', {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ id, archived: true }),
    });
    if (res.ok) {
      setInvoices(prev => prev.map(i => i.id === id ? { ...i, archived: true } : i));
      setShowBuilder(false);
      setEditingId(null);
      showToast('Invoice archived.');
    }
  };

  const unarchiveInvoice = async (id) => {
    const token = await getToken();
    const res = await fetch('/api/admin/invoices', {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ id, archived: false }),
    });
    if (res.ok) {
      setInvoices(prev => prev.map(i => i.id === id ? { ...i, archived: false } : i));
      showToast('Invoice restored.');
    }
  };

  const deleteInvoice = async (id) => {
    const inv = invoices.find(i => i.id === id);
    const msg = inv?.square_invoice_id
      ? 'Permanently delete this invoice? This cannot be undone.\n\nNote: the Square copy of this invoice will remain — only the local record is deleted.'
      : 'Permanently delete this invoice? This cannot be undone.';
    if (!window.confirm(msg)) return;
    const token = await getToken();
    const res = await fetch('/api/admin/invoices', {
      method:  'DELETE',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ id }),
    });
    if (res.ok) {
      setInvoices(prev => prev.filter(i => i.id !== id));
      setShowBuilder(false);
      setEditingId(null);
      showToast('Invoice deleted.');
    }
  };

  // ── Booking helpers ────────────────────────────────────────────────────────
  const createBooking = async (inv) => {
    const token = await getToken();
    const res = await fetch('/api/admin/bookings', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ invoice_id: inv.id, event_date: inv.event_date, event_time: inv.event_time || null, duration_minutes: inv.duration_minutes || 180, address: inv.event_address || null, status: 'confirmed' }),
    });
    if (res.ok) {
      const b = await res.json();
      setBookings(prev => [...prev, b]);
      showToast('Event booked.');
    } else {
      const err = await res.json();
      alert(err.error || 'Failed to create booking.');
    }
  };

  const deleteBooking = async (bookingId) => {
    if (!window.confirm('Remove this booking? The invoice will remain.')) return;
    const token = await getToken();
    const res = await fetch('/api/admin/bookings', {
      method:  'DELETE',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ id: bookingId }),
    });
    if (res.ok) {
      setBookings(prev => prev.filter(b => b.id !== bookingId));
      showToast('Booking removed.');
    }
  };

  // ── Event-time conflict check ────────────────────────────────────────────
  const findEventConflict = (inv) => {
    if (!inv.event_date || !inv.event_time) return null;
    const startA = timeToMins(inv.event_time);
    const endA = startA + (inv.duration_minutes || 180);
    return bookings.find(b => {
      if (b.invoice_id === inv.id) return false;
      if (b.status !== 'confirmed') return false;
      if (b.event_date !== inv.event_date) return false;
      if (!b.event_time) return false;
      const startB = timeToMins(b.event_time);
      const endB = startB + (b.duration_minutes || 180);
      return startA < endB && startB < endA;
    }) || null;
  };

  const confirmNoConflict = (inv) => {
    const conflict = findEventConflict(inv);
    if (!conflict) return true;
    const startB = format12h(conflict.event_time);
    const endB = format12h(addMinutes(conflict.event_time, conflict.duration_minutes || 180));
    const who = conflict.invoices?.customers?.name || 'another customer';
    return window.confirm(
      `Conflict: there's already an event on ${inv.event_date} from ${startB}–${endB} (${who}). Continue anyway?`
    );
  };

  // ── Schedule event ─────────────────────────────────────────────────────────
  const scheduleEvent = async (inv) => {
    const existingBooking = bookings.find(b => b.invoice_id === inv.id && !['cancelled', 'rescheduled'].includes(b.status));
    let booking = existingBooking;
    if (!booking) {
      if (!inv.event_date) { alert('Please set an event date before scheduling.'); return; }
      if (!confirmNoConflict(inv)) return;
      const token = await getToken();
      const res = await fetch('/api/admin/bookings', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body:    JSON.stringify({ invoice_id: inv.id, event_date: inv.event_date, event_time: inv.event_time || null, duration_minutes: inv.duration_minutes || 180, address: inv.event_address || null, status: 'confirmed' }),
      });
      if (!res.ok) { const err = await res.json(); alert(err.error || 'Failed to create booking.'); return; }
      booking = await res.json();
      setBookings(prev => [...prev, booking]);
      showToast('Event scheduled.');
    }
    onScheduleAndNavigate?.(booking);
  };

  // ── Line item helpers ──────────────────────────────────────────────────────
  const addItem = () => setForm(f => ({ ...f, line_items: [...f.line_items, { ...EMPTY_ITEM }] }));
  const remItem = (idx) => setForm(f => ({ ...f, line_items: f.line_items.filter((_, i) => i !== idx) }));
  const setItem = (idx, field, val) => setForm(f => {
    const items = [...f.line_items];
    items[idx] = { ...items[idx], [field]: val };
    return { ...f, line_items: items };
  });

  // ── Build form from quote ──────────────────────────────────────────────────
  const buildFormFromQuote = (q) => {
    const lines = [
      { description: q.package_name, qty: q.guest_count, unit_price: String(q.package_price) },
      ...buildProteinLines(q, menuItems),
      ...buildAddonAndFeeLines(q, menuItems),
    ];
    const eventTime = parsePreferredTime(q.preferred_time);
    const eventEndTime = eventTime ? addMinutes(eventTime, computeWindow(q.guest_count).totalMins) : '';
    return {
      ...emptyForm,
      customer_id:    q.customer_id || '',
      quote_id:       q.id          || '',
      line_items:     lines,
      event_date:     q.event_date  || '',
      event_time:     eventTime,
      event_end_time: eventEndTime,
      event_address:  q.event_address || '',
      tax_rate:       '7.75',
      payment_method: q.payment_method || 'credit_card',
    };
  };

  // ── Save (preserves existing status when editing) ────────────────────────
  const handleSave = () => {
    if (editingId) {
      const currentStatus = invoices.find(i => i.id === editingId)?.status || 'draft';
      saveInvoice(currentStatus);
    } else {
      saveInvoice('draft');
    }
  };

  // ── Cancel builder ───────────────────────────────────────────────────────
  const handleDiscard = () => {
    if (window.confirm('Cancel editing? Any unsaved changes will be lost.')) {
      setShowBuilder(false);
      setEditingId(null);
    }
  };

  // ── Save + immediately send via Square ─────────────────────────────────────
  const handleBuilderSend = async () => {
    if (!form.customer_id) { alert('Please select a customer.'); return; }
    if (form.line_items.some(i => !String(i.description).trim())) { alert('All line items need a description.'); return; }
    if (!form.payment_method) { alert('Please choose a payment method.'); return; }
    setSaving(true);
    const token = await getToken();
    const payload = {
      customer_id:     form.customer_id,
      quote_id:        form.quote_id    || null,
      invoice_title:   form.invoice_title || null,
      payment_method:  form.payment_method,
      line_items:      form.line_items.map(i => ({ description: String(i.description).trim(), qty: parseFloat(i.qty) || 0, unit_price: parseFloat(i.unit_price) || 0 })),
      subtotal:        parseFloat(subtotal.toFixed(2)),
      discount_type:   form.discount_type,
      discount_value:  parseFloat(form.discount_value) || 0,
      discount_amount: parseFloat(discountAmt.toFixed(2)),
      tax_rate:        parseFloat(form.tax_rate) || 7.75,
      tax_amount:      parseFloat(taxAmount.toFixed(2)),
      total:           parseFloat(grandTotal.toFixed(2)),
      status:           'draft',
      due_date:         form.due_date   || null,
      event_date:       form.event_date || null,
      event_time:       form.event_time || null,
      event_address:    form.event_address || null,
      duration_minutes: (() => {
        if (form.event_time && form.event_end_time) {
          const diff = timeToMins(form.event_end_time) - timeToMins(form.event_time);
          if (diff > 0) return diff;
        }
        return 180;
      })(),
      comments:         form.comments   || null,
    };
    const res = await fetch('/api/admin/invoices', {
      method:  editingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify(editingId ? { id: editingId, ...payload } : payload),
    });
    if (!res.ok) { const err = await res.json(); alert(err.error || 'Save failed.'); setSaving(false); return; }
    const saved = await res.json();
    setInvoices(prev => editingId ? prev.map(i => i.id === saved.id ? saved : i) : [saved, ...prev]);
    setShowBuilder(false); setEditingId(null); setSaving(false);
    sendInvoice(saved);
  };

  // ── Order requests: active quotes with no linked invoice ───────────────────
  const orderRequests = useMemo(() => {
    const quoteIdsWithInvoice = new Set(invoices.map(i => i.quote_id).filter(Boolean));
    return quotes.filter(q =>
      !q.archived &&
      ['new', 'contacted', 'booked', 'confirmed'].includes(q.status) &&
      !quoteIdsWithInvoice.has(q.id)
    );
  }, [quotes, invoices]);

  // jsPDF's standard fonts only support WinAnsiEncoding (~Latin-1 plus common smart
  // punctuation) — anything outside that, most commonly emoji, doesn't throw, it just
  // renders as garbled characters (e.g. "ÿý"). Filtering them out before they reach
  // doc.text() is the fix, since there's no embedded Unicode font to fall back to.
  const sanitizeForPdf = (text) => {
    if (text == null) return text;
    return String(text)
      .replace(/[\u{10000}-\u{10FFFF}]/gu, '')           // emoji and anything else needing a surrogate pair
      .replace(/[←-⯿️]/g, '');            // arrows/symbols/dingbats still outside WinAnsi
  };

  // ── PDF generation ─────────────────────────────────────────────────────────
  const downloadPDF = async (inv) => {
    // Square invoices: open the Square-generated PDF (consistent with what customer received)
    if (inv.square_payment_url) {
      window.open(inv.square_payment_url, '_blank');
      return;
    }
    const { default: jsPDF } = await import('jspdf');
    const doc = new jsPDF();
    const loadImg = (url) => new Promise(resolve => {
      const img = new Image(); img.crossOrigin = 'anonymous';
      img.onload = () => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0); resolve(c.toDataURL('image/png')); };
      img.onerror = () => resolve(null); img.src = url;
    });
    const logoData = await loadImg('/images/logo.png');
    if (logoData) doc.addImage(logoData, 'PNG', 12, 4, 28, 28);
    const tx = logoData ? 45 : 15;
    doc.setFont(undefined, 'bold'); doc.setFontSize(17); doc.setTextColor(234, 88, 12);
    doc.text('FIESTA CATERING CO.', tx, 14);
    doc.setFont(undefined, 'normal'); doc.setFontSize(8.5); doc.setTextColor(120, 120, 120);
    doc.text('Anaheim, CA 92805', tx, 20);
    doc.text('(555) 123-4567  ·  hello@fiestacatering.example', tx, 25);
    doc.setFont(undefined, 'bold'); doc.setFontSize(22); doc.setTextColor(31, 20, 15);
    doc.text('INVOICE', 195, 14, { align: 'right' });
    doc.setFont(undefined, 'normal'); doc.setFontSize(9); doc.setTextColor(110, 110, 110);
    doc.text(`#${inv.invoice_number}`, 195, 21, { align: 'right' });
    doc.text(`Date: ${new Date(inv.created_at).toLocaleDateString('en-US')}`, 195, 27, { align: 'right' });
    if (inv.due_date)   doc.text(`Due: ${inv.due_date}`,     195, 33, { align: 'right' });
    if (inv.event_date) doc.text(`Event: ${inv.event_date}`, 195, inv.due_date ? 39 : 33, { align: 'right' });
    doc.setDrawColor(252, 231, 210); doc.setLineWidth(0.7); doc.line(15, 44, 195, 44);
    let y = 52;
    doc.setFont(undefined, 'bold'); doc.setFontSize(8); doc.setTextColor(160, 160, 160);
    doc.text('BILL TO', 15, y); y += 5;
    doc.setFont(undefined, 'bold'); doc.setFontSize(11); doc.setTextColor(31, 20, 15);
    doc.text(sanitizeForPdf(inv.customers?.name) || '—', 15, y); y += 5;
    doc.setFont(undefined, 'normal'); doc.setFontSize(9); doc.setTextColor(100, 100, 100);
    if (inv.customers?.email) { doc.text(sanitizeForPdf(inv.customers.email), 15, y); y += 5; }
    if (inv.customers?.phone) { doc.text(sanitizeForPdf(inv.customers.phone), 15, y); }
    y = 82;
    doc.setFillColor(252, 231, 210); doc.rect(15, y - 6, 180, 9, 'F');
    doc.setFont(undefined, 'bold'); doc.setFontSize(8.5); doc.setTextColor(31, 20, 15);
    doc.text('DESCRIPTION', 18, y);
    doc.text('QTY',        138, y, { align: 'right' });
    doc.text('UNIT PRICE', 163, y, { align: 'right' });
    doc.text('TOTAL',      193, y, { align: 'right' });
    y += 7;
    doc.setFont(undefined, 'normal'); doc.setFontSize(9); doc.setTextColor(60, 60, 60);
    (inv.line_items || []).forEach((item, idx) => {
      if (y > 258) { doc.addPage(); y = 20; }
      const lineTotal = (parseFloat(item.qty || 0) * parseFloat(item.unit_price || 0)).toFixed(2);
      if (idx % 2 === 1) { doc.setFillColor(249, 249, 249); doc.rect(15, y - 5.5, 180, 8, 'F'); }
      doc.text(sanitizeForPdf(item.description) || '—', 18, y);
      doc.text(String(item.qty ?? 1),            138, y, { align: 'right' });
      doc.text(`$${parseFloat(item.unit_price || 0).toFixed(2)}`, 163, y, { align: 'right' });
      doc.text(`$${lineTotal}`,                  193, y, { align: 'right' });
      y += 8;
    });
    y += 4;
    doc.setDrawColor(220, 220, 220); doc.setLineWidth(0.3); doc.line(128, y, 195, y); y += 6;
    doc.setFontSize(9); doc.setTextColor(100, 100, 100);
    doc.text('Subtotal:',              142, y);
    doc.text(`$${parseFloat(inv.subtotal || 0).toFixed(2)}`, 193, y, { align: 'right' }); y += 6;
    if (parseFloat(inv.discount_amount || 0) > 0) {
      const discLabel = inv.discount_type === 'percent'
        ? `Discount (${inv.discount_value}%):`
        : 'Discount:';
      doc.text(discLabel, 142, y);
      doc.text(`-$${parseFloat(inv.discount_amount).toFixed(2)}`, 193, y, { align: 'right' }); y += 6;
    }
    doc.text(`Tax (${inv.tax_rate}%):`, 142, y);
    doc.text(`$${parseFloat(inv.tax_amount || 0).toFixed(2)}`, 193, y, { align: 'right' }); y += 1;
    doc.setDrawColor(220, 220, 220); doc.line(128, y + 1, 195, y + 1); y += 6;
    doc.setFont(undefined, 'bold'); doc.setFontSize(11); doc.setTextColor(234, 88, 12);
    doc.text('TOTAL DUE:', 142, y);
    doc.text(`$${parseFloat(inv.total || 0).toFixed(2)}`, 193, y, { align: 'right' });
    if (inv.comments) {
      y += 10;
      doc.setFont(undefined, 'bold'); doc.setFontSize(8); doc.setTextColor(100, 100, 100);
      doc.text('NOTES:', 15, y); y += 5;
      doc.setFont(undefined, 'normal'); doc.setFontSize(9); doc.setTextColor(80, 80, 80);
      const lines = doc.splitTextToSize(sanitizeForPdf(inv.comments), 170);
      doc.text(lines, 15, y);
    }
    doc.setFont(undefined, 'normal'); doc.setFontSize(8); doc.setTextColor(170, 170, 170);
    doc.text('Thank you for choosing Fiesta Catering Co.!', 105, 281, { align: 'center' });
    doc.text('(555) 123-4567  ·  hello@fiestacatering.example  ·  fiestacatering.example', 105, 286, { align: 'center' });
    doc.save(`${inv.invoice_number}.pdf`);
  };

  // ── Email helpers ──────────────────────────────────────────────────────────
  const emailInvoice = (inv) => {
    const sub  = encodeURIComponent(`Your Fiesta Catering Co. Invoice ${inv.invoice_number}`);
    const body = encodeURIComponent(
      `Hi ${inv.customers?.name || 'there'},\n\n` +
      `Please find your invoice ${inv.invoice_number} for $${parseFloat(inv.total || 0).toFixed(2)}` +
      (inv.due_date ? `, due on ${inv.due_date}` : '') + ` attached to this email.\n\n` +
      `Note: please attach the PDF invoice file to this email before sending.\n\n` +
      `Thank you for choosing Fiesta Catering Co.!\n\nFiesta Catering Co.\n(555) 123-4567 · hello@fiestacatering.example`
    );
    window.open(`mailto:${inv.customers?.email || ''}?subject=${sub}&body=${body}`);
  };

  const emailBalanceReminder = (inv) => {
    const sub  = encodeURIComponent(`Friendly Reminder: Invoice ${inv.invoice_number} is Past Due`);
    const body = encodeURIComponent(
      `Hi ${inv.customers?.name || 'there'},\n\nThis is a friendly reminder that invoice ${inv.invoice_number} ` +
      `for $${parseFloat(inv.total || 0).toFixed(2)} is currently past due.\n\n` +
      `Please arrange payment at your earliest convenience.\n\n` +
      `Thank you,\nFiesta Catering Co.\n(555) 123-4567 · hello@fiestacatering.example`
    );
    window.open(`mailto:${inv.customers?.email || ''}?subject=${sub}&body=${body}`);
  };

  // ── Square send ────────────────────────────────────────────────────────────
  const sendViaSquare = async (inv) => {
    if (!inv.customers?.email) { alert('This customer has no email address. Add one before sending via Square.'); return; }
    if (!confirmNoConflict(inv)) return;
    setSquareSending(inv.id);
    const token = await getToken();
    const res = await fetch('/api/admin/invoices/send-square', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ id: inv.id }),
    });
    let data = {};
    try { data = await res.json(); } catch {}
    setSquareSending(null);
    if (!res.ok) {
      const step = data?.failed_step ? `\nFailed at: ${data.failed_step}` : '';
      const details = (data?.square_errors || [])
        .map(e => `  [${e.category}/${e.code}] ${e.detail}`)
        .join('\n');
      alert(`Square send failed: ${data?.error || 'Unknown error'}${step}${details ? '\n\nSquare errors:\n' + details : ''}`);
      return;
    }
    setInvoices(prev => prev.map(i => i.id === data.id ? data : i));
    setSquareSuccessInv(data);
  };

  // ── Branded email send (Zelle/Venmo/Cash/Check — no Square invoice created) ─────
  const sendViaEmail = async (inv) => {
    if (!inv.customers?.email) { alert('This customer has no email address. Add one before sending the invoice.'); return; }
    if (!confirmNoConflict(inv)) return;
    setEmailSending(inv.id);
    const token = await getToken();
    const res = await fetch('/api/admin/invoices/send-email', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ id: inv.id }),
    });
    let data = {};
    try { data = await res.json(); } catch {}
    setEmailSending(null);
    if (!res.ok) { alert(`Send failed: ${data?.error || 'Unknown error'}`); return; }
    setInvoices(prev => prev.map(i => i.id === data.id ? data : i));
    showToast(`Invoice ${data.invoice_number} emailed to ${inv.customers.name || inv.customers.email}.`);
  };

  // ── Dispatch by the invoice's chosen payment method ──────────────────────────
  // The single place every "send" action (builder button, list quick-send, Actions-column
  // Email button) routes through, so they all behave identically. Same inference openEdit
  // uses: a never-sent invoice with no payment_method has to have one chosen first (never
  // silently assume); one that's already been sent via Square (square_invoice_id present)
  // is known to be credit_card even without the column set, since that predates this field.
  const sendInvoice = (inv) => {
    const effectiveMethod = inv.payment_method || (inv.square_invoice_id ? 'credit_card' : '');
    if (!effectiveMethod) {
      alert('This invoice has no payment method set. Choose one to continue.');
      openEdit(inv);
      return;
    }
    if (effectiveMethod !== 'credit_card') {
      sendViaEmail(inv);
    } else {
      sendViaSquare(inv);
    }
  };

  const copyPaymentLink = (inv) => {
    navigator.clipboard.writeText(inv.square_payment_url).then(() => {
      setCopied(inv.id);
      setTimeout(() => setCopied(null), 2000);
    });
  };

  // ── Filtered invoice list ──────────────────────────────────────────────────
  const filteredInvoices = invoices.filter(i => {
    if (listStatus === 'archived') return i.archived === true;
    if (i.archived) return false;
    if (listStatus !== 'all' && i.status !== listStatus) return false;
    if (listFrom && (i.event_date || i.due_date || '') < listFrom) return false;
    if (listTo   && (i.event_date || i.due_date || '') > listTo)   return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <select
            value={listStatus === 'archived' ? 'all' : listStatus}
            onChange={e => setListStatus(e.target.value)}
            className="p-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:border-[#ea580c]"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="sent">Sent</option>
            <option value="invoice_sent">Invoice Sent (Square)</option>
            <option value="confirmed">Confirmed</option>
            <option value="paid">Paid</option>
            <option value="completed">Completed</option>
            <option value="past_due">Past Due</option>
          </select>
          <button
            onClick={() => setListStatus(s => s === 'archived' ? 'all' : 'archived')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold border transition ${listStatus === 'archived' ? 'bg-[#ea580c] text-white border-[#ea580c]' : 'bg-white text-[#ea580c] border-[#ea580c] hover:bg-orange-50'}`}
          >
            {listStatus === 'archived' ? 'Showing Archived' : 'Archived'}
          </button>
          <div className="flex items-center gap-1">
            <label className="text-xs text-gray-500 font-medium">From</label>
            <input type="date" value={listFrom} onChange={e => setListFrom(e.target.value)}
              className="p-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:border-[#ea580c]" />
          </div>
          <div className="flex items-center gap-1">
            <label className="text-xs text-gray-500 font-medium">To</label>
            <input type="date" value={listTo} onChange={e => setListTo(e.target.value)}
              className="p-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:border-[#ea580c]" />
          </div>
          {(listFrom || listTo) && (
            <button onClick={() => { setListFrom(''); setListTo(''); }} className="text-gray-400 hover:text-red-500 transition p-1">
              <IconXSm />
            </button>
          )}
          <span className="text-xs text-gray-400">{filteredInvoices.length} invoice{filteredInvoices.length !== 1 ? 's' : ''}</span>
        </div>
        <div className="flex gap-2">
          <button onClick={() => syncFromSquare()} disabled={syncing} className="flex items-center gap-1.5 text-xs text-gray-500 border border-gray-200 px-3 py-2 rounded-lg hover:border-[#ea580c] hover:text-[#ea580c] transition disabled:opacity-50">
            <IconSync cls={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} /> {syncing ? 'Syncing…' : 'Sync from Square'}
          </button>
          <button onClick={() => syncFromSquare()} disabled={syncing} className="flex items-center gap-1.5 text-xs text-gray-500 border border-gray-200 px-3 py-2 rounded-lg hover:border-[#ea580c] hover:text-[#ea580c] transition disabled:opacity-50">
            <IconRefresh /> Refresh
          </button>
          <button onClick={exportPaymentsCSV} className="flex items-center gap-1.5 text-xs text-gray-500 border border-gray-200 px-3 py-2 rounded-lg hover:border-[#ea580c] hover:text-[#ea580c] transition">
            <IconDownload cls="w-4 h-4" /> Export Payments CSV
          </button>
          <button onClick={openNew} className="bg-[#ea580c] text-white px-5 py-2 rounded-lg font-semibold text-sm hover:bg-[#c2410c] transition">+ New Invoice</button>
        </div>
      </div>

      {/* ── Invoice builder ──────────────────────────────────────────────────── */}
      {showBuilder && (
        <div id="invoice-builder" className="bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
          {/* Builder header */}
          <div className="bg-gray-50 border-b border-gray-200 px-6 py-4 flex justify-between items-center">
            <h3 className="font-bold text-[#1f140f] text-lg">{editingId ? 'Edit Invoice' : 'New Invoice'}</h3>
            <button onClick={handleDiscard} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition">
              <IconX />
            </button>
          </div>

          {/* ── DETAILS section ──────────────────────────────────────────────── */}
          <div className="px-6 py-5 border-b border-gray-100">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Details</p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Customer *</label>
                <select
                  value={form.customer_id}
                  onChange={e => setForm(f => ({ ...f, customer_id: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c] bg-white"
                >
                  <option value="">— Select customer —</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>{c.name}{c.email ? ` (${c.email})` : ''}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Invoice Title</label>
                <input
                  type="text"
                  placeholder="e.g. Smith Wedding Catering"
                  value={form.invoice_title}
                  onChange={e => setForm(f => ({ ...f, invoice_title: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Event Date</label>
                <input type="date" value={form.event_date} min={new Date().toISOString().split('T')[0]} onChange={e => setForm(f => ({ ...f, event_date: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Event Time</label>
                <select value={form.event_time} onChange={e => setForm(f => ({ ...f, event_time: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c] bg-white">
                  <option value="">— No time set —</option>
                  {(() => {
                    const opts = [];
                    for (let h = 7; h <= 22; h++) {
                      for (let m = 0; m < 60; m += 30) {
                        if (h === 22 && m > 0) break;
                        const period = h >= 12 ? 'PM' : 'AM';
                        const h12 = (h % 12) || 12;
                        const label = `${h12}:${String(m).padStart(2, '0')} ${period}`;
                        const value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
                        opts.push(<option key={value} value={value}>{label}</option>);
                      }
                    }
                    return opts;
                  })()}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">
                  End Time
                  {form.event_time && form.event_end_time && (() => {
                    const diff = timeToMins(form.event_end_time) - timeToMins(form.event_time);
                    if (diff <= 0) return null;
                    const hrs = diff / 60;
                    const hrLabel = `${Number.isInteger(hrs) ? hrs : hrs.toFixed(1)} hr`;
                    return (
                      <span className="ml-2 text-gray-400 font-normal normal-case">
                        ({format12h(form.event_time)} – {format12h(form.event_end_time)} · {hrLabel})
                      </span>
                    );
                  })()}
                </label>
                <select
                  value={form.event_end_time}
                  onChange={e => setForm(f => ({ ...f, event_end_time: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c] bg-white"
                >
                  <option value="">— No end time —</option>
                  {(() => {
                    const startMins = timeToMins(form.event_time);
                    const opts = [];
                    for (let h = 7; h <= 23; h++) {
                      for (let m = 0; m < 60; m += 30) {
                        if (h === 23 && m > 30) break;
                        const totalMins = h * 60 + m;
                        if (totalMins <= startMins) continue;
                        const period = h >= 12 ? 'PM' : 'AM';
                        const h12 = (h % 12) || 12;
                        const label = `${h12}:${String(m).padStart(2, '0')} ${period}`;
                        const value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
                        opts.push(<option key={value} value={value}>{label}</option>);
                      }
                    }
                    return opts;
                  })()}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-gray-500 block mb-1">Event Address</label>
                <input
                  type="text"
                  placeholder="Street address, city, zip"
                  value={form.event_address}
                  onChange={e => setForm(f => ({ ...f, event_address: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Due Date</label>
                <input type="date" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
              </div>
              {editingId && (() => {
                const inv = invoices.find(i => i.id === editingId);
                return (
                  <div>
                    <label className="text-xs font-bold text-gray-500 block mb-1">Invoice ID</label>
                    <p className="font-mono text-sm text-gray-700 p-3 bg-gray-50 rounded-lg border border-gray-200">
                      {inv?.invoice_number || '—'}
                    </p>
                    {inv?.square_invoice_id && (
                      <p className="text-xs text-gray-400 mt-1">
                        Square reference (for reconciliation): <span className="font-mono">{inv.square_invoice_id}</span>
                      </p>
                    )}
                  </div>
                );
              })()}
              {editingId && (() => {
                const currentStatus = invoices.find(i => i.id === editingId)?.status || 'draft';
                return (
                  <div>
                    <label className="text-xs font-bold text-gray-500 block mb-1">Status</label>
                    <div className="w-full p-3 border border-gray-200 rounded-lg bg-gray-50">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold capitalize ${STATUS_COLORS[currentStatus] || 'bg-gray-100 text-gray-600'}`}>
                        {currentStatus.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 mt-1">Square updates this automatically — not manually editable.</p>
                  </div>
                );
              })()}
            </div>
            <div className="mt-4">
              <label className="text-xs font-bold text-gray-500 block mb-1">MESSAGE TO CUSTOMER</label>
              <textarea
                rows={3}
                placeholder="Deposit info, special instructions, notes for the client…"
                value={form.comments}
                onChange={e => setForm(f => ({ ...f, comments: e.target.value }))}
                className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c] resize-none"
              />
              <p className="text-xs text-gray-400 mt-1">This appears on the Square invoice the customer receives.</p>
            </div>
          </div>

          {/* ── LINE ITEMS section ───────────────────────────────────────────── */}
          <div className="px-6 py-5 border-b border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Line Items</p>
              <button onClick={addItem} className="text-xs text-[#ea580c] font-semibold hover:underline">+ Add Item</button>
            </div>
            <div className="space-y-2">
              <div className="hidden sm:grid grid-cols-12 gap-2 text-xs font-bold text-gray-400 px-1">
                <span className="col-span-5">Description</span>
                <span className="col-span-2 text-center">Qty</span>
                <span className="col-span-2 text-right">Price per unit</span>
                <span className="col-span-2 text-right">Total</span>
                <span className="col-span-1" />
              </div>
              {form.line_items.map((item, idx) => (
                <div key={idx}>
                  {/* Mobile card */}
                  <div className="sm:hidden border border-gray-200 rounded-lg p-3 space-y-2">
                    <div className="flex items-start gap-2">
                      <div className="flex-1">
                        <LineItemCombobox
                          value={item.description}
                          onChange={val => setItem(idx, 'description', val)}
                          onSelect={m => {
                            const items = [...form.line_items];
                            const price = m.price != null ? parseFloat(m.price).toFixed(2) : items[idx].unit_price;
                            items[idx] = { ...items[idx], description: m.label, unit_price: price };
                            setForm(f => ({ ...f, line_items: items }));
                          }}
                          menuItems={menuItems}
                        />
                      </div>
                      <button
                        onClick={() => remItem(idx)}
                        disabled={form.line_items.length === 1}
                        className="text-red-400 hover:text-red-600 disabled:opacity-20 p-2 -mr-1 -mt-1"
                      >
                        <IconXSm />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] text-gray-400 font-bold block mb-0.5">Qty</label>
                        <input
                          className="w-full p-2 border border-gray-200 rounded-lg text-sm text-center focus:outline-none focus:border-[#ea580c]"
                          type="number" min="0" step="1"
                          value={item.qty}
                          onChange={e => setItem(idx, 'qty', e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-gray-400 font-bold block mb-0.5">Price</label>
                        <input
                          className="w-full p-2 border border-gray-200 rounded-lg text-sm text-right focus:outline-none focus:border-[#ea580c]"
                          type="number" min="0" step="0.01" placeholder="0.00"
                          value={item.unit_price}
                          onChange={e => setItem(idx, 'unit_price', e.target.value)}
                          onBlur={e => setItem(idx, 'unit_price', parseFloat(e.target.value || 0).toFixed(2))}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-gray-400 font-bold block mb-0.5">Total</label>
                        <p className="p-2 text-sm font-semibold text-gray-700 text-right">
                          ${(parseFloat(item.qty || 0) * parseFloat(item.unit_price || 0)).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Desktop row */}
                  <div className="hidden sm:grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-5">
                      <LineItemCombobox
                        value={item.description}
                        onChange={val => setItem(idx, 'description', val)}
                        onSelect={m => {
                          const items = [...form.line_items];
                          const price = m.price != null ? parseFloat(m.price).toFixed(2) : items[idx].unit_price;
                          items[idx] = { ...items[idx], description: m.label, unit_price: price };
                          setForm(f => ({ ...f, line_items: items }));
                        }}
                        menuItems={menuItems}
                      />
                    </div>
                    <input
                      className="col-span-2 p-2 border border-gray-200 rounded-lg text-sm text-center focus:outline-none focus:border-[#ea580c]"
                      type="number" min="0" step="1"
                      value={item.qty}
                      onChange={e => setItem(idx, 'qty', e.target.value)}
                    />
                    <input
                      className="col-span-2 p-2 border border-gray-200 rounded-lg text-sm text-right focus:outline-none focus:border-[#ea580c]"
                      type="number" min="0" step="0.01" placeholder="0.00"
                      value={item.unit_price}
                      onChange={e => setItem(idx, 'unit_price', e.target.value)}
                      onBlur={e => setItem(idx, 'unit_price', parseFloat(e.target.value || 0).toFixed(2))}
                    />
                    <span className="col-span-2 text-sm font-semibold text-gray-700 text-right">
                      ${(parseFloat(item.qty || 0) * parseFloat(item.unit_price || 0)).toFixed(2)}
                    </span>
                    <button
                      onClick={() => remItem(idx)}
                      disabled={form.line_items.length === 1}
                      className="col-span-1 flex justify-center text-red-400 hover:text-red-600 disabled:opacity-20"
                    >
                      <IconXSm />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── DISCOUNT + TAX section ───────────────────────────────────────── */}
          <div className="px-6 py-4 border-b border-gray-100">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-gray-500 whitespace-nowrap">Discount</label>
                <div className="flex rounded-lg border border-gray-300 overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setForm(f => ({ ...f, discount_type: 'flat' }))}
                    className={`px-2 py-1.5 font-semibold transition ${form.discount_type === 'flat' ? 'bg-[#ea580c] text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                  >$</button>
                  <button
                    type="button"
                    onClick={() => setForm(f => ({ ...f, discount_type: 'percent' }))}
                    className={`px-2 py-1.5 font-semibold transition ${form.discount_type === 'percent' ? 'bg-[#ea580c] text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                  >%</button>
                </div>
                <input
                  type="number" min="0" step="0.01" placeholder="0"
                  value={form.discount_value}
                  onChange={e => setForm(f => ({ ...f, discount_value: e.target.value }))}
                  className="w-20 p-2 border border-gray-300 rounded-lg text-sm text-right focus:outline-none focus:border-[#ea580c]"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-gray-500 whitespace-nowrap">Tax Rate (%)</label>
                <input
                  type="number" min="0" max="30" step="0.01"
                  value={form.tax_rate}
                  onChange={e => setForm(f => ({ ...f, tax_rate: e.target.value }))}
                  className="w-20 p-2 border border-gray-300 rounded-lg text-sm text-right focus:outline-none focus:border-[#ea580c]"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-gray-500 whitespace-nowrap">Deposit Amount</label>
                {grandTotal > 100 ? (
                  <input
                    type="number" min="100" step="0.01" placeholder="100"
                    value={form.deposit_amount}
                    onChange={e => { setForm(f => ({ ...f, deposit_amount: e.target.value })); setDepositError(''); }}
                    className={`w-24 p-2 border rounded-lg text-sm text-right focus:outline-none focus:border-[#ea580c] ${depositError ? 'border-red-400 bg-red-50' : 'border-gray-300'}`}
                  />
                ) : (
                  <span className="text-xs text-gray-400 italic">Full balance (total ≤ $100)</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-gray-500 whitespace-nowrap">Payment Method</label>
                <select
                  value={form.payment_method}
                  onChange={e => setForm(f => ({ ...f, payment_method: e.target.value }))}
                  className="p-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:border-[#ea580c]"
                >
                  <option value="">Choose…</option>
                  {PAYMENT_METHODS.map(m => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
              </div>
            </div>
            {depositError && <p className="text-xs text-red-500 font-bold mt-2">{depositError}</p>}
            {form.payment_method && form.payment_method !== 'credit_card' && (
              <p className="text-xs text-gray-400 mt-2">
                This invoice will be sent as a branded Fiesta Catering Co. email with {INVOICE_METHOD_LABEL[form.payment_method]} payment instructions — no Square invoice will be created.
              </p>
            )}
          </div>

          {/* ── PAYMENTS LEDGER ──────────────────────────────────────────────── */}
          {editingId && (() => {
            const inv = invoices.find(i => i.id === editingId);
            if (!inv) return null;
            const payments = [...(inv.invoice_payments || [])].sort((a, b) => new Date(b.paid_at) - new Date(a.paid_at));
            const paidSoFar = payments.reduce((s, p) => s + parseFloat(p.amount || 0), 0);
            const remaining = Math.max(0, parseFloat(inv.total || 0) - paidSoFar);
            const METHOD_LABEL = { card_square: 'Card (Square)', cash: 'Cash', zelle: 'Zelle', venmo: 'Venmo', check: 'Check' };
            return (
              <div className="px-6 py-5 border-b border-gray-100">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Payments</p>
                  <p className="text-sm font-bold text-[#ea580c]">Remaining: ${remaining.toFixed(2)}</p>
                </div>
                {payments.length === 0 ? (
                  <p className="text-xs text-gray-400 italic">No payments recorded yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {payments.map(p => (
                      <div key={p.id} className="flex items-center justify-between text-sm bg-gray-50 rounded-lg px-3 py-2">
                        <div className="min-w-0">
                          <span className="font-semibold text-gray-800">${parseFloat(p.amount).toFixed(2)}</span>
                          <span className="text-gray-400 text-xs ml-2">{new Date(p.paid_at).toLocaleDateString()}</span>
                          {p.note && <span className="text-gray-400 text-xs ml-2 truncate">{p.note}</span>}
                        </div>
                        <span className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ml-2 ${p.source === 'manual' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                          {METHOD_LABEL[p.method] || p.method} · {p.source === 'manual' ? 'Manual' : 'Square'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* ── TOTALS + ACTIONS ─────────────────────────────────────────────── */}
          <div className="px-6 py-5">
            <div className="flex justify-end mb-5">
              <div className="text-right space-y-1 w-full sm:w-auto sm:min-w-[220px]">
                <div className="flex justify-between text-sm text-gray-600"><span>Subtotal</span><span>${subtotal.toFixed(2)}</span></div>
                {discountAmt > 0 && (
                  <div className="flex justify-between text-sm text-green-700">
                    <span>Discount {form.discount_type === 'percent' ? `(${form.discount_value}%)` : ''}</span>
                    <span>-${discountAmt.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm text-gray-600"><span>Tax ({form.tax_rate}%)</span><span>${taxAmount.toFixed(2)}</span></div>
                <div className="flex justify-between text-base font-bold text-[#ea580c] border-t border-gray-200 pt-1">
                  <span>Total Due</span><span>${grandTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Action buttons: Cancel, Save Draft, Send via Square */}
            <div className="flex gap-2 flex-wrap items-center pt-4 border-t border-gray-100">
              <button
                onClick={handleDiscard}
                className="px-4 py-2.5 border border-red-200 text-red-600 rounded-lg font-semibold text-sm hover:bg-red-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg font-semibold text-sm hover:bg-gray-50 transition disabled:opacity-50"
              >
                {saving ? 'Saving…' : (editingId ? 'Save Changes' : 'Save Draft')}
              </button>
              <button
                onClick={handleBuilderSend}
                disabled={saving}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-[#1f140f] text-white rounded-lg font-semibold text-sm hover:bg-black transition disabled:opacity-50"
              >
                {form.payment_method && form.payment_method !== 'credit_card'
                  ? <><IconMail cls="w-4 h-4" /> Send Invoice Email</>
                  : <><IconUpload cls="w-4 h-4" /> Send via Square</>}
              </button>
              {editingId && (() => {
                const inv = invoices.find(i => i.id === editingId);
                // Record Payment is needed for ALL sent invoices, not just Square ones —
                // Zelle/Venmo/Cash/Check invoices never get a square_invoice_id at all, so
                // gating on that would hide the button for exactly the invoices that need
                // it most (their payments only ever get recorded manually, here).
                if (!inv || inv.status === 'draft') return null;
                return (
                  <button
                    onClick={() => setRecordPaymentInv(inv)}
                    disabled={saving}
                    className="flex items-center gap-1.5 px-4 py-2.5 border border-green-300 text-green-700 rounded-lg font-semibold text-sm hover:bg-green-50 transition disabled:opacity-50"
                  >
                    <IconCash cls="w-4 h-4" /> Record Payment
                  </button>
                );
              })()}
              {editingId && (() => {
                const inv = invoices.find(i => i.id === editingId);
                if (inv?.status !== 'confirmed') return null;
                return (
                  <button
                    onClick={() => scheduleEvent(inv)}
                    disabled={saving}
                    className="flex items-center gap-1.5 px-4 py-2.5 bg-green-600 text-white rounded-lg font-semibold text-sm hover:bg-green-700 transition disabled:opacity-50"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                    Schedule
                  </button>
                );
              })()}
              {editingId && (() => {
                const inv = invoices.find(i => i.id === editingId);
                if (inv?.archived) {
                  return (
                    <div className="flex items-center gap-2 ml-auto">
                      <button
                        onClick={() => unarchiveInvoice(editingId)}
                        className="flex items-center gap-1.5 px-4 py-2.5 border border-[#ea580c] text-[#ea580c] rounded-lg font-semibold text-sm hover:bg-orange-50 transition"
                      >
                        <IconArchive /> Unarchive
                      </button>
                      <button
                        onClick={() => deleteInvoice(editingId)}
                        className="flex items-center gap-1.5 px-4 py-2.5 border border-red-300 text-red-600 rounded-lg font-semibold text-sm hover:bg-red-50 transition"
                      >
                        Delete
                      </button>
                    </div>
                  );
                }
                const isOpenOnSquare = inv?.square_invoice_id && !['paid', 'completed'].includes(inv?.status);
                if (isOpenOnSquare) {
                  return (
                    <button
                      disabled
                      title="This invoice has an open balance on Square and can't be archived until it's paid in full."
                      className="flex items-center gap-1.5 px-4 py-2.5 border border-gray-200 text-gray-300 rounded-lg font-semibold text-sm cursor-not-allowed ml-auto"
                    >
                      <IconArchive /> Archive
                    </button>
                  );
                }
                return (
                  <button
                    onClick={() => archiveInvoice(editingId)}
                    className="flex items-center gap-1.5 px-4 py-2.5 border border-gray-200 text-gray-500 rounded-lg font-semibold text-sm hover:bg-gray-100 transition ml-auto"
                  >
                    <IconArchive /> Archive
                  </button>
                );
              })()}
            </div>

            {/* Book Event — only when status is 'paid' */}
            {editingId && (() => {
              const inv = invoices.find(i => i.id === editingId);
              if (!inv || inv.status !== 'paid') return null;
              const booking = bookings.find(b => b.invoice_id === editingId);
              if (booking) {
                return (
                  <div className="flex items-center gap-3 mt-4 border border-green-200 bg-green-50 rounded-lg px-4 py-3">
                    <span className="flex items-center gap-1.5 text-green-700 text-xs font-bold flex-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                      Booked — {booking.event_date}
                    </span>
                    <button
                      onClick={() => deleteBooking(booking.id)}
                      className="text-xs font-semibold text-red-500 hover:text-red-700 hover:bg-red-50 px-3 py-1.5 rounded-lg transition"
                    >
                      Unbook
                    </button>
                  </div>
                );
              }
              return (
                <div className="flex items-center gap-3 mt-4 border border-[#ea580c]/30 bg-orange-50 rounded-lg px-4 py-3">
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-[#1f140f]">Deposit paid — ready to book</p>
                    <p className="text-xs text-gray-500 mt-0.5">Creates a confirmed booking on the calendar for {inv.event_date || 'this event'}.</p>
                  </div>
                  <button
                    onClick={() => createBooking(inv)}
                    className="flex items-center gap-1.5 bg-[#ea580c] text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-[#c2410c] transition whitespace-nowrap"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                    Book Event
                  </button>
                </div>
              );
            })()}

            {/* Balance Reminder — only when editing a past-due invoice */}
            {editingId && (() => {
              const inv = invoices.find(i => i.id === editingId);
              return inv?.status === 'past_due' && inv?.customers?.email;
            })() && (
              <div className="flex items-center gap-3 mt-4 border border-red-100 bg-red-50 rounded-lg px-4 py-3">
                <span className="text-red-700 text-xs font-semibold flex-1">This invoice is past due.</span>
                <button
                  onClick={() => emailBalanceReminder(invoices.find(i => i.id === editingId))}
                  className="flex items-center gap-1.5 bg-red-600 text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-red-700 transition"
                >
                  <IconWarning /> Send Balance Reminder
                </button>
              </div>
            )}

            {/* Delete Request — only when building a new invoice from an order request */}
            {!editingId && form.quote_id && onDismissOrderRequest && orderRequests.some(r => r.id === form.quote_id) && (() => {
              const q = orderRequests.find(r => r.id === form.quote_id);
              return (
                <div className="flex items-center gap-3 mt-4 border border-gray-200 rounded-lg px-4 py-3">
                  <span className="text-xs text-gray-500 flex-1">This order request can be removed from the queue without creating an invoice.</span>
                  <button
                    onClick={() => {
                      if (!window.confirm(`Remove "${q?.customer_name || q?.email}" from the order-requests queue?\n\nThe quote will be archived. You can restore it from the Quotes section if needed.`)) return;
                      if (!window.confirm('Confirm: archive this order request? The quote stays in the Quotes section.')) return;
                      onDismissOrderRequest(form.quote_id);
                      handleDiscard();
                    }}
                    className="flex items-center gap-1.5 text-sm font-semibold text-red-600 border border-red-200 hover:bg-red-50 px-3 py-1.5 rounded-lg transition whitespace-nowrap"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                    Delete Request
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ── Order Request rows (action required) ───────────────────────────────── */}
      {!loading && orderRequests.length > 0 && (
        <div id="order-requests" className="bg-white rounded-xl border border-orange-200 shadow-sm overflow-hidden">
          <div className="bg-orange-50 border-b border-orange-200 px-4 py-2 flex items-center gap-2">
            <svg className="w-4 h-4 text-orange-600 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
            <span className="text-xs font-bold text-orange-700 uppercase tracking-wide">Action Required — Order Requests ({orderRequests.length})</span>
          </div>
          <div className="divide-y divide-orange-100">
            {orderRequests.map(q => (
              <div
                key={q.id}
                className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 px-4 py-3 hover:bg-orange-50 transition cursor-pointer"
                onClick={() => {
                  setForm(buildFormFromQuote(q));
                  setEditingId(null);
                  setShowBuilder(true);
                  setTimeout(() => document.getElementById('invoice-builder')?.scrollIntoView({ behavior: 'smooth' }), 100);
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-2 h-2 rounded-full bg-orange-500 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-800 truncate">{q.customer_name || q.email}</p>
                    <p className="text-xs text-gray-500 truncate">{q.package_name} · {q.guest_count} guests · {q.event_date ? new Date(q.event_date).toLocaleDateString() : 'No date'}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3 sm:flex-shrink-0">
                  <div className="text-left sm:text-right flex-shrink-0">
                    <p className="text-sm font-bold text-orange-600">${Number(q.total || 0).toFixed(2)}</p>
                    <p className="text-xs text-gray-400 capitalize">{q.status}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      className="flex items-center gap-1 text-xs font-semibold text-white bg-orange-500 hover:bg-orange-600 transition px-3 py-1.5 rounded-lg flex-shrink-0"
                      onClick={e => {
                        e.stopPropagation();
                        setForm(buildFormFromQuote(q));
                        setEditingId(null);
                        setShowBuilder(true);
                        setTimeout(() => document.getElementById('invoice-builder')?.scrollIntoView({ behavior: 'smooth' }), 100);
                      }}
                    >
                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                      </svg>
                      Create Invoice
                    </button>
                    {onDismissOrderRequest && (
                      <button
                        className="text-xs font-semibold text-gray-400 hover:text-red-600 border border-gray-200 hover:border-red-300 hover:bg-red-50 transition px-2 py-1.5 rounded-lg flex-shrink-0"
                        onClick={e => {
                          e.stopPropagation();
                          if (!window.confirm(`Remove "${q.customer_name || q.email}" from the order-requests queue?\n\nThe quote will be archived. You can restore it from the Quotes section if needed.`)) return;
                          if (!window.confirm('Confirm: archive this order request? The quote stays in the Quotes section.')) return;
                          onDismissOrderRequest(q.id);
                        }}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Invoice list ───────────────────────────────────────────────────────── */}
      {loading ? (
        <p className="text-center text-gray-400 py-12">Loading invoices…</p>
      ) : filteredInvoices.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <p className="text-gray-400 mb-2">{invoices.length === 0 ? 'No invoices yet.' : 'No invoices match your filters.'}</p>
          {invoices.length === 0 && <p className="text-sm text-gray-400">Click <strong className="text-gray-600">+ New Invoice</strong> to create the first one.</p>}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          {/* Mobile card list */}
          <div className="sm:hidden divide-y divide-gray-100">
            {filteredInvoices.map(inv => (
              <div
                key={inv.id}
                className={`p-4 active:bg-gray-50 transition cursor-pointer ${inv.status === 'past_due' ? 'bg-red-50/40' : ''}`}
                onClick={() => openEdit(inv)}
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-gray-500">{inv.invoice_number}</p>
                    <p className="font-semibold text-gray-900 truncate">{inv.customers?.name || '—'}</p>
                    {inv.customers?.email && <p className="text-xs text-gray-400 truncate">{inv.customers.email}</p>}
                  </div>
                  <div className="shrink-0 flex flex-col items-end gap-1">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${STATUS_COLORS[inv.status] || 'bg-gray-100 text-gray-600'}`}>
                      {(inv.status || 'draft').replace('_', ' ')}
                    </span>
                    {inv.payment_method && inv.payment_method !== 'credit_card' && (
                      <span className="text-xs text-gray-400">via {INVOICE_METHOD_LABEL[inv.payment_method]}</span>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1 text-xs text-gray-600 mb-2">
                  <p><span className="text-gray-400">Event: </span>{inv.event_date || '—'}</p>
                  <p><span className="text-gray-400">Due: </span>{inv.due_date || '—'}</p>
                  <p className="font-bold text-gray-900 text-sm">${parseFloat(inv.total || 0).toFixed(2)}</p>
                  {parseFloat(inv.amount_paid || 0) > 0 && (
                    <p className="text-green-700 font-semibold">${parseFloat(inv.amount_paid).toFixed(2)} paid</p>
                  )}
                </div>
                {inv.square_payment_url && (
                  <div className="flex items-center gap-1 mb-2" onClick={e => e.stopPropagation()}>
                    <a
                      href={inv.square_payment_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-blue-600 hover:underline font-semibold"
                    >
                      <IconLink cls="w-3 h-3" /> Pay link
                    </a>
                    <button
                      onClick={() => copyPaymentLink(inv)}
                      className="flex items-center text-gray-400 hover:text-gray-700 ml-1"
                      title="Copy payment link"
                    >
                      {copied === inv.id
                        ? <IconCheck cls="w-3 h-3 text-green-600" />
                        : <IconCopy cls="w-3 h-3" />
                      }
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-3 flex-wrap pt-2 border-t border-gray-100" onClick={e => e.stopPropagation()}>
                  <button onClick={() => openEdit(inv)} className="text-xs text-[#ea580c] hover:underline font-semibold">Edit</button>
                  {inv.square_payment_url ? (
                    <a
                      href={inv.square_payment_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-gray-600 hover:underline font-semibold"
                      title="Open Square invoice to download PDF"
                    >
                      <IconDownload cls="w-3 h-3" /> PDF
                    </a>
                  ) : (
                    <button
                      onClick={() => downloadPDF(inv)}
                      className="flex items-center gap-1 text-xs text-gray-600 hover:underline font-semibold"
                    >
                      <IconDownload cls="w-3 h-3" /> PDF
                    </button>
                  )}
                  {(() => {
                    const effectiveMethod = inv.payment_method || (inv.square_invoice_id ? 'credit_card' : '');
                    const isCard  = effectiveMethod === 'credit_card';
                    const isEmail = effectiveMethod && !isCard;
                    const sending = isEmail ? emailSending === inv.id : squareSending === inv.id;
                    return (
                      <button
                        onClick={() => sendInvoice(inv)}
                        disabled={sending}
                        className="flex items-center gap-1 text-xs text-blue-600 hover:underline font-semibold disabled:opacity-50"
                      >
                        {isCard ? <IconUpload cls="w-3 h-3" /> : <IconMail cls="w-3 h-3" />}
                        {sending ? '…' : (isCard ? 'Square' : effectiveMethod ? 'Email' : 'Send')}
                      </button>
                    );
                  })()}
                  {inv.status === 'confirmed' && (
                    <button
                      onClick={() => scheduleEvent(inv)}
                      className="flex items-center gap-1 text-xs font-semibold text-white bg-green-600 hover:bg-green-700 px-2 py-1 rounded transition"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                      Schedule
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  {['Invoice #', 'Customer', 'Event Date', 'Total', 'Due Date', 'Status', 'Payment', 'Actions'].map(h => (
                    <th key={h} className="text-left p-4 font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredInvoices.map(inv => (
                  <tr
                    key={inv.id}
                    className={`hover:bg-gray-50 transition cursor-pointer ${inv.status === 'past_due' ? 'bg-red-50/40' : ''}`}
                    onClick={() => openEdit(inv)}
                  >
                    <td className="p-4 font-mono text-xs font-bold text-gray-600">{inv.invoice_number}</td>
                    <td className="p-4">
                      <p className="font-semibold text-gray-900">{inv.customers?.name || '—'}</p>
                      {inv.customers?.email && <p className="text-xs text-gray-400">{inv.customers.email}</p>}
                    </td>
                    <td className="p-4 text-gray-600 whitespace-nowrap">{inv.event_date || '—'}</td>
                    <td className="p-4 font-bold text-gray-900">${parseFloat(inv.total || 0).toFixed(2)}</td>
                    <td className="p-4 text-gray-600 whitespace-nowrap">{inv.due_date || '—'}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${STATUS_COLORS[inv.status] || 'bg-gray-100 text-gray-600'}`}>
                        {(inv.status || 'draft').replace('_', ' ')}
                      </span>
                      {inv.payment_method && inv.payment_method !== 'credit_card' && (
                        <p className="text-xs text-gray-400 mt-1">via {INVOICE_METHOD_LABEL[inv.payment_method]}</p>
                      )}
                    </td>
                    <td className="p-4 whitespace-nowrap" onClick={e => e.stopPropagation()}>
                      {parseFloat(inv.amount_paid || 0) > 0 && (
                        <p className="text-xs font-semibold text-green-700">
                          ${parseFloat(inv.amount_paid).toFixed(2)} / ${parseFloat(inv.total || 0).toFixed(2)} paid
                        </p>
                      )}
                      {inv.square_payment_url && (
                        <div className="flex items-center gap-1 mt-1">
                          <a
                            href={inv.square_payment_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={e => e.stopPropagation()}
                            className="flex items-center gap-1 text-xs text-blue-600 hover:underline font-semibold"
                          >
                            <IconLink cls="w-3 h-3" /> Pay link
                          </a>
                          <button
                            onClick={e => { e.stopPropagation(); copyPaymentLink(inv); }}
                            className="flex items-center text-gray-400 hover:text-gray-700 ml-1"
                            title="Copy payment link"
                          >
                            {copied === inv.id
                              ? <IconCheck cls="w-3 h-3 text-green-600" />
                              : <IconCopy cls="w-3 h-3" />
                            }
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="p-4" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button onClick={() => openEdit(inv)} className="text-xs text-[#ea580c] hover:underline font-semibold">Edit</button>
                        {inv.square_payment_url ? (
                          <a
                            href={inv.square_payment_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={e => e.stopPropagation()}
                            className="flex items-center gap-1 text-xs text-gray-600 hover:underline font-semibold"
                            title="Open Square invoice to download PDF"
                          >
                            <IconDownload cls="w-3 h-3" /> PDF
                          </a>
                        ) : (
                          <button
                            onClick={() => downloadPDF(inv)}
                            className="flex items-center gap-1 text-xs text-gray-600 hover:underline font-semibold"
                          >
                            <IconDownload cls="w-3 h-3" /> PDF
                          </button>
                        )}
                        {(() => {
                          const effectiveMethod = inv.payment_method || (inv.square_invoice_id ? 'credit_card' : '');
                          const isCard  = effectiveMethod === 'credit_card';
                          const isEmail = effectiveMethod && !isCard;
                          const sending = isEmail ? emailSending === inv.id : squareSending === inv.id;
                          return (
                            <button
                              onClick={() => sendInvoice(inv)}
                              disabled={sending}
                              className="flex items-center gap-1 text-xs text-blue-600 hover:underline font-semibold disabled:opacity-50"
                            >
                              {isCard ? <IconUpload cls="w-3 h-3" /> : <IconMail cls="w-3 h-3" />}
                              {sending ? '…' : (isCard ? 'Square' : effectiveMethod ? 'Email' : 'Send')}
                            </button>
                          );
                        })()}
                        {inv.status === 'confirmed' && (
                          <button
                            onClick={() => scheduleEvent(inv)}
                            className="flex items-center gap-1 text-xs font-semibold text-white bg-green-600 hover:bg-green-700 px-2 py-1 rounded transition"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                            Schedule
                          </button>
                        )}
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${STATUS_COLORS[inv.status] || 'bg-gray-100 text-gray-600'}`}>
                          {(inv.status || 'draft').replace(/_/g, ' ')}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Post-Square success modal */}
      {squareSuccessInv && (
        <SquareSuccessModal
          inv={squareSuccessInv}
          onDownloadPDF={downloadPDF}
          onEmailCustomer={emailInvoice}
          onClose={() => setSquareSuccessInv(null)}
        />
      )}

      {recordPaymentInv && (
        <RecordPaymentModal
          inv={recordPaymentInv}
          getToken={getToken}
          showToast={showToast}
          onClose={() => setRecordPaymentInv(null)}
          onRecorded={async () => {
            setRecordPaymentInv(null);
            await syncFromSquare();
          }}
        />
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
