'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import CalendarTab        from './_components/CalendarTab';
import EventsTab          from './_components/EventsTab';
import EmailModal         from './_components/EmailModal';
import CustomersTab       from './_components/CustomersTab';
import InvoicesTab        from './_components/InvoicesTab';
import BlockedDatesManager from './_components/BlockedDatesManager';
import MenuManager         from './_components/MenuManager';
import GalleryManager      from './_components/GalleryManager';
import ExpensesTab         from './_components/ExpensesTab';

// ── Inline SVG icons ──────────────────────────────────────────────────────────
function IconMail({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="2,7 12,13 22,7"/></svg>;
}
function IconUpload({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M16 12l-4-4-4 4M12 8v8"/></svg>;
}
function IconRefresh({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>;
}
function IconArchive({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>;
}
function IconBell({cls='w-5 h-5'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"/></svg>;
}
function IconWarning({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01"/></svg>;
}
function IconX({cls='w-5 h-5'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
}
function IconCheck({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>;
}
function IconZap({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>;
}
function IconPhone({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.81a19.79 19.79 0 01-3.07-8.67A2 2 0 012 .18h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L6.09 7.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 14v2.92z"/></svg>;
}
function IconKey({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>;
}
function IconFlask({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h6M10 9L6 19h12l-4-10M9 3v6m6-6v6"/></svg>;
}
function IconTrash({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>;
}

const STATUS_COLORS = {
  new:          'bg-blue-100 text-blue-700',
  contacted:    'bg-yellow-100 text-yellow-700',
  booked:       'bg-green-100 text-green-700',
  invoice_sent: 'bg-indigo-100 text-indigo-700',
  confirmed:    'bg-green-200 text-green-800',
  completed:    'bg-gray-200 text-gray-700',
  lead:         'bg-gray-100 text-gray-500',
  cancelled:    'bg-red-100 text-red-700',
};

export default function AdminDashboard() {
  const router = useRouter();
  const notifRef    = useRef(null);
  const adminDropRef = useRef(null);

  const [user, setUser]               = useState(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [activeTab, setActiveTab]     = useState('overview');
  const [toast, setToast]             = useState('');

  // Admin name dropdown state
  const [dropdownHover, setDropdownHover]   = useState(false);
  const [dropdownPinned, setDropdownPinned] = useState(false);

  // Data
  const [quotes, setQuotes]           = useState([]);
  const [quotesLoading, setQL]        = useState(false);
  const [ingredients, setIngredients] = useState([]);
  const [ingredientsLoading, setIL]   = useState(false);

  // Quotes UI state
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedIds, setSelectedIds]   = useState(new Set());
  const [selectedQuote, setSelectedQuote] = useState(null);

  // Email modal
  const [emailModal, setEmailModal] = useState(null);

  // Prefill invoice builder from quote
  const [prefillQuote, setPrefillQuote] = useState(null);

  // Quote Requests date range filter
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo]     = useState('');

  // Global search
  const [globalSearch, setGlobalSearch]   = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchData, setSearchData]       = useState({ customers: [], invoices: [] });

  // Bookings
  const [bookings, setBookings]       = useState([]);
  const [eventsJumpTo, setEventsJumpTo] = useState(null);
  const [jumpToInvoiceId, setJumpToInvoiceId] = useState(null);
  const [customersJumpTo, setCustomersJumpTo] = useState(null);

  // Square catalog sync state
  const [squareSyncing, setSquareSyncing]   = useState(false);
  const [squareSyncedAt, setSquareSyncedAt] = useState(null);

  // Square env toggle
  const [squareEnv, setSquareEnv]         = useState('sandbox');
  const [squareConfirm, setSquareConfirm] = useState(false);
  const [squareLoading, setSquareLoading] = useState(false);

  // Payment instructions + package prices (app_settings — editable without code)
  const [paymentSettings, setPaymentSettings] = useState({
    venmo_handle: '', zelle_contact: '', check_payable_to: '', deposit_balance_disclaimer: '',
    package_price_basic: '', package_price_complete: '', package_price_supreme: '',
  });
  const [paymentSettingsSaving, setPaymentSettingsSaving] = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState([]);
  const [notifDropOpen, setNotifDropOpen] = useState(false);
  const [notifPanelOpen, setNotifPanelOpen] = useState(false);
  const [selectedNotifIds, setSelectedNotifIds] = useState(new Set());

  // ── Fetchers ──────────────────────────────────────────────────────────────

  const fetchQuotes = useCallback(async () => {
    setQL(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setQL(false); return; }
    const res = await fetch('/api/admin/quotes', {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    const body = await res.json();
    setQuotes(Array.isArray(body) ? body : []);
    setQL(false);
  }, []);

  const fetchIngredients = useCallback(async () => {
    setIL(true);
    const { data, error } = await supabase
      .from('ingredients').select('*').order('category').order('display_order');
    console.log('[fetchIngredients] rows:', data?.length ?? 0, error ? 'ERROR:' + error.message : 'ok');
    setIngredients(data || []);
    setIL(false);
  }, []);

  const loadSearchData = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const t = session.access_token;
    const [cr, ir] = await Promise.all([
      fetch('/api/admin/customers', { headers: { Authorization: `Bearer ${t}` } }),
      fetch('/api/admin/invoices',  { headers: { Authorization: `Bearer ${t}` } }),
    ]);
    const [custs, invs] = await Promise.all([cr.json(), ir.json()]);
    setSearchData({
      customers: Array.isArray(custs) ? custs : [],
      invoices:  Array.isArray(invs)  ? invs  : [],
    });
  }, []);

  const fetchSettings = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    try {
      const res = await fetch('/api/admin/settings', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) {
        const d = await res.json();
        if (d.square_environment) setSquareEnv(d.square_environment);
        if (d.square_last_sync)   setSquareSyncedAt(d.square_last_sync);
        setPaymentSettings(p => ({
          venmo_handle:               d.venmo_handle ?? p.venmo_handle,
          zelle_contact:              d.zelle_contact ?? p.zelle_contact,
          check_payable_to:           d.check_payable_to ?? p.check_payable_to,
          deposit_balance_disclaimer: d.deposit_balance_disclaimer ?? p.deposit_balance_disclaimer,
          package_price_basic:        d.package_price_basic    ?? p.package_price_basic,
          package_price_complete:     d.package_price_complete ?? p.package_price_complete,
          package_price_supreme:      d.package_price_supreme  ?? p.package_price_supreme,
        }));
      }
    } catch {}
  }, []);

  const fetchBookings = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    try {
      const res = await fetch('/api/admin/bookings', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) setBookings(await res.json());
    } catch {}
  }, []);

  const fetchNotifications = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    try {
      const res = await fetch('/api/admin/notifications', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) {
        const d = await res.json();
        setNotifications(Array.isArray(d) ? d : []);
      }
    } catch {}
  }, []);

  // ── Auth gate ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!supabase) { router.replace('/admin/login'); return; }
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) { router.replace('/admin/login'); return; }
      setUser(session.user);
      setPageLoading(false);
      fetchQuotes();
      fetchIngredients();
      loadSearchData();
      fetchSettings();
      fetchNotifications();
      fetchBookings();
    });
  }, [router, fetchQuotes, fetchIngredients, loadSearchData, fetchSettings, fetchNotifications, fetchBookings]);

  // Load sync time on ingredients tab
  useEffect(() => {
    if (activeTab === 'ingredients') {
      if (ingredients.length === 0 && !ingredientsLoading) fetchIngredients();
    }
  }, [activeTab, ingredients.length, ingredientsLoading, fetchIngredients]);

  // Realtime: notifications INSERT
  useEffect(() => {
    if (!supabase) return;
    const ch = supabase
      .channel('admin-notifications')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, payload => {
        setNotifications(prev => [payload.new, ...prev]);
      })
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, []);

  // Realtime: quotes INSERT/UPDATE — update arrays in place, no full reload
  useEffect(() => {
    if (!supabase) return;
    const ch = supabase
      .channel('admin-quotes-rt')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'quotes' }, payload => {
        setQuotes(prev => [payload.new, ...prev]);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'quotes' }, payload => {
        setQuotes(prev => prev.map(q => q.id === payload.new.id ? { ...q, ...payload.new } : q));
      })
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, []);

  // Click outside notif dropdown
  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifDropOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Click outside admin dropdown to unpin
  useEffect(() => {
    const handler = (e) => {
      if (adminDropRef.current && !adminDropRef.current.contains(e.target)) {
        setDropdownPinned(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Global search filter
  useEffect(() => {
    if (!globalSearch.trim() || globalSearch.length < 2) {
      setSearchResults(null);
      return;
    }
    setSearchLoading(true);
    const timer = setTimeout(() => {
      const s = globalSearch.toLowerCase();
      const matchQ = quotes.filter(q =>
        (q.customer_name || '').toLowerCase().includes(s) ||
        (q.first_name   || '').toLowerCase().includes(s) ||
        (q.last_name    || '').toLowerCase().includes(s) ||
        (q.email        || '').toLowerCase().includes(s) ||
        (q.phone        || '').toLowerCase().includes(s) ||
        (q.quote_id     || '').toLowerCase().includes(s)
      ).slice(0, 4);
      const matchC = searchData.customers.filter(c =>
        (c.name       || '').toLowerCase().includes(s) ||
        (c.first_name || '').toLowerCase().includes(s) ||
        (c.last_name  || '').toLowerCase().includes(s) ||
        (c.email      || '').toLowerCase().includes(s) ||
        (c.phone      || '').toLowerCase().includes(s)
      ).slice(0, 4);
      const matchI = searchData.invoices.filter(i =>
        (i.invoice_number     || '').toLowerCase().includes(s) ||
        (i.customers?.name    || '').toLowerCase().includes(s) ||
        (i.customers?.email   || '').toLowerCase().includes(s)
      ).slice(0, 4);
      setSearchResults({ quotes: matchQ, customers: matchC, invoices: matchI });
      setSearchLoading(false);
    }, 200);
    return () => clearTimeout(timer);
  }, [globalSearch, quotes, searchData]);

  // ── Toast ──────────────────────────────────────────────────────────────────
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // ── Quote actions ─────────────────────────────────────────────────────────
  const updateQuoteStatus = async (id, status) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    await fetch('/api/admin/quotes', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ id, status }),
    });
    setQuotes(prev => prev.map(q => q.id === id ? { ...q, status } : q));
    if (selectedQuote?.id === id) setSelectedQuote(p => ({ ...p, status }));
  };

  const updateQuoteNotes = async (id, admin_notes) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    await fetch('/api/admin/quotes', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ id, admin_notes }),
    });
    setQuotes(prev => prev.map(q => q.id === id ? { ...q, admin_notes } : q));
  };

  const archiveQuote = async (id) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    await fetch('/api/admin/quotes', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ id, archived: true }),
    });
    setQuotes(prev => prev.map(q => q.id === id ? { ...q, archived: true } : q));
    setSelectedQuote(null);
    showToast('Quote archived.');
  };

  const unarchiveQuote = async (id) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    await fetch('/api/admin/quotes', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ id, archived: false }),
    });
    setQuotes(prev => prev.map(q => q.id === id ? { ...q, archived: false } : q));
    showToast('Quote restored.');
  };

  const deleteQuote = async (id) => {
    if (!window.confirm('Delete this quote? This cannot be undone.')) return;
    if (!window.confirm('Are you absolutely sure? This permanently deletes the quote and all associated data.')) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const res = await fetch('/api/admin/quotes', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setQuotes(prev => prev.filter(q => q.id !== id));
      setSelectedQuote(null);
      showToast('Quote deleted.');
    }
  };

  // ── Row selection ─────────────────────────────────────────────────────────
  const toggleSelect = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectedIds(prev =>
      prev.size === filteredQuotes.length
        ? new Set()
        : new Set(filteredQuotes.map(q => q.id))
    );
  };

  // ── Ingredient toggle ──────────────────────────────────────────────────────
  const toggleIngredient = async (id, current) => {
    const is_active = !current;
    const { data } = await supabase.from('ingredients').update({ is_active }).eq('id', id).select().single();
    if (data) setIngredients(prev => prev.map(i => i.id === id ? { ...i, is_active } : i));
  };

  // ── CSV export ────────────────────────────────────────────────────────────
  const exportToCSV = () => {
    const headers = ['Quote ID','Submitted','Name','Email','Phone','Event Date','City','Guests','Package','Pkg Price','Meat 1','Meat 2','Meat 3','Meat 4','Guac','Street Dogs','Elotes','Esquites','Aguas Qty','Aguas Flavors','Contact Time','Contact Method','Comments','Mailing List','Subtotal','Tax','Total','Status','Admin Notes'];
    const rows = filteredQuotes.map(q => [
      q.quote_id, new Date(q.created_at).toLocaleDateString(),
      q.customer_name, q.email, q.phone,
      q.event_date, q.event_city, q.guest_count,
      q.package_name, q.package_price,
      q.meat_1, q.meat_2, q.meat_3, q.meat_4 || '',
      q.guac?'Yes':'No', q.hotdogs?'Yes':'No', q.elotes?'Yes':'No', q.esquites?'Yes':'No',
      q.aguas_qty, q.agua_flavors || '',
      q.contact_time, q.contact_method, q.comments || '', q.mailing_list?'Yes':'No',
      q.subtotal, q.tax, q.total, q.status, q.admin_notes || '',
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g,'""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fiesta-catering-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  };

  // ── Square catalog sync ───────────────────────────────────────────────────
  const syncToSquare = async () => {
    setSquareSyncing(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setSquareSyncing(false); return; }
    try {
      const res = await fetch('/api/admin/square/sync-catalog', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setSquareSyncedAt(data.synced_at);
        showToast(`Synced ${data.synced} items to Square.`);
      } else {
        alert(data.error || 'Sync failed.');
      }
    } catch (e) {
      alert('Sync failed: ' + e.message);
    }
    setSquareSyncing(false);
  };

  // ── Square env toggle ─────────────────────────────────────────────────────
  const doToggleSquareEnv = async () => {
    const newEnv = squareEnv === 'sandbox' ? 'production' : 'sandbox';
    setSquareLoading(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ square_environment: newEnv }),
      });
    }
    setSquareEnv(newEnv);
    setSquareConfirm(false);
    setSquareLoading(false);
    showToast(`Square switched to ${newEnv}.`);
  };

  // ── Payment instructions settings ───────────────────────────────────────────
  const savePaymentSettings = async () => {
    setPaymentSettingsSaving(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify(paymentSettings),
      });
      showToast('Payment instructions saved.');
    }
    setPaymentSettingsSaving(false);
  };

  // ── Notifications ─────────────────────────────────────────────────────────
  const notifAction = async (action, ids) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const res = await fetch('/api/admin/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ action, ids }),
    });
    if (!res.ok) return;
    if (action === 'clear') {
      setNotifications(prev => ids === 'all' ? [] : prev.filter(n => !ids.includes(n.id)));
    } else {
      const read = action === 'markRead';
      setNotifications(prev => prev.map(n => (ids === 'all' || ids.includes(n.id)) ? { ...n, read } : n));
    }
    setSelectedNotifIds(new Set());
  };

  const openNotifTarget = async (n) => {
    notifAction('markRead', [n.id]);

    if (n.link_type === 'quote' && n.link_id) {
      const q = quotes.find(q => q.id === n.link_id);
      if (q) { setSelectedQuote(q); setActiveTab('quotes'); return; }
      showToast('That item no longer exists.');
      return;
    }
    if (n.link_type === 'booking' && n.link_id) {
      const b = bookings.find(b => b.id === n.link_id);
      if (b) { setEventsJumpTo(b); setActiveTab('events'); return; }
      showToast('That item no longer exists.');
      return;
    }
    if (n.link_type === 'invoice' && n.link_id) {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      try {
        const res = await fetch('/api/admin/invoices', { headers: { Authorization: `Bearer ${session.access_token}` } });
        const list = res.ok ? await res.json() : [];
        if (Array.isArray(list) && list.some(i => i.id === n.link_id)) {
          setJumpToInvoiceId(n.link_id);
          setActiveTab('invoices');
          return;
        }
      } catch {}
      showToast('That item no longer exists.');
      return;
    }

    setActiveTab(n.link_tab || 'quotes');
  };

  const toggleSelectNotif = (id) => {
    setSelectedNotifIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const allNotifsSelected = notifications.length > 0 && selectedNotifIds.size === notifications.length;

  const toggleSelectAllNotifs = () => {
    setSelectedNotifIds(allNotifsSelected ? new Set() : new Set(notifications.map(n => n.id)));
  };

  const selectedNotifTarget = () => allNotifsSelected ? 'all' : Array.from(selectedNotifIds);

  const confirmClearNotifs = (ids) => {
    const count = ids === 'all' ? notifications.length : ids.length;
    if (!window.confirm(`Delete ${count} notification${count === 1 ? '' : 's'}? This cannot be undone.`)) return;
    notifAction('clear', ids);
  };

  const closeNotifPanel = () => {
    setNotifPanelOpen(false);
    setSelectedNotifIds(new Set());
  };

  // ── Logout ────────────────────────────────────────────────────────────────
  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/admin/login');
  };

  // ── Derived ───────────────────────────────────────────────────────────────
  const filteredQuotes = quotes.filter(q => {
    if (statusFilter === 'archived') return q.archived === true;
    if (q.archived) return false;
    if (statusFilter !== 'all' && q.status !== statusFilter) return false;
    if (dateFrom && q.event_date < dateFrom) return false;
    if (dateTo   && q.event_date > dateTo)   return false;
    return true;
  });

  const selectedQuotes = quotes.filter(q => selectedIds.has(q.id));

  const stats = {
    total:     quotes.filter(q => !q.archived).length,
    new:       quotes.filter(q => !q.archived && q.status === 'new').length,
    contacted: quotes.filter(q => !q.archived && q.status === 'contacted').length,
    booked:    quotes.filter(q => !q.archived && (q.status === 'booked' || q.status === 'confirmed')).length,
  };

  const invoiceStats = {
    total:   searchData.invoices.filter(i => !i.archived).length,
    pastDue: searchData.invoices.filter(i => !i.archived && i.status === 'past_due').length,
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  if (pageLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-[#fffaf5]"><p className="text-gray-400">Loading…</p></div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">

      {/* Sandbox banner */}
      {squareEnv === 'sandbox' && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-center">
          <p className="text-xs font-semibold text-amber-700 flex items-center justify-center gap-1.5">
            <IconFlask cls="w-3 h-3" /> Square Sandbox Mode — test invoices only, no real charges
          </p>
        </div>
      )}

      {/* Top nav */}
      <header className="bg-[#ea580c] border-b border-[#c2410c] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">

          {/* Logo → Overview */}
          <button onClick={() => setActiveTab('overview')} className="shrink-0">
            <img src="/images/logo.png" alt="Fiesta Catering Co." className="h-20 w-auto object-contain" onError={e => { e.target.style.display='none'; }} />
          </button>

          {/* Global search — inline on desktop only; mobile gets its own full-width row below */}
          <GlobalSearchBox
            className="flex-1 min-w-0 hidden sm:block relative max-w-xl"
            globalSearch={globalSearch} setGlobalSearch={setGlobalSearch}
            searchLoading={searchLoading} searchResults={searchResults} setSearchResults={setSearchResults}
            setActiveTab={setActiveTab} setSelectedQuote={setSelectedQuote}
          />

          {/* Right: bell + admin name */}
          <div className="flex items-center gap-2 shrink-0 ml-auto sm:ml-0">

            {/* Notification bell */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => { setNotifPanelOpen(true); setNotifDropOpen(false); }}
                onMouseEnter={() => setNotifDropOpen(true)}
                onMouseLeave={() => setNotifDropOpen(false)}
                className="relative p-2 rounded-lg hover:bg-white/20 text-white hover:text-white transition"
                title="Notifications"
              >
                <IconBell />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-[10px] text-white font-bold flex items-center justify-center">
                    {Math.min(unreadCount, 9)}
                  </span>
                )}
              </button>
              {notifDropOpen && (
                <div
                  className="fixed left-4 right-4 top-28 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:w-80 pt-1 z-50"
                  onMouseEnter={() => setNotifDropOpen(true)}
                  onMouseLeave={() => setNotifDropOpen(false)}
                >
                  <div className="bg-white border border-gray-200 rounded-xl shadow-xl">
                    <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Recent Notifications</p>
                      <button onClick={() => { setNotifPanelOpen(true); setNotifDropOpen(false); }} className="text-xs text-[#ea580c] font-semibold">View all</button>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-sm text-gray-400 text-center py-6">No notifications yet.</p>
                    ) : (
                      <div className="divide-y divide-gray-100 max-h-72 overflow-y-auto">
                        {notifications.slice(0, 5).map(n => (
                          <button
                            key={n.id}
                            onClick={() => { setNotifDropOpen(false); openNotifTarget(n); }}
                            className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition ${!n.read ? 'bg-blue-50/40' : ''}`}
                          >
                            <p className={`text-sm font-medium truncate ${!n.read ? 'text-gray-900' : 'text-gray-600'}`}>{n.title}</p>
                            {n.body && <p className="text-xs text-gray-400 mt-0.5 truncate">{n.body}</p>}
                            <p className="text-[10px] text-gray-300 mt-0.5">{new Date(n.created_at).toLocaleString()}</p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Admin name with hover/click dropdown */}
            <div
              ref={adminDropRef}
              className="relative"
              onMouseEnter={() => setDropdownHover(true)}
              onMouseLeave={() => setDropdownHover(false)}
            >
              <button
                onClick={() => setDropdownPinned(p => !p)}
                className="flex items-center gap-1.5 text-sm text-white font-medium px-3 py-2 rounded-lg hover:bg-white/20 transition"
              >
                <span className="max-w-[140px] truncate hidden lg:inline">{user?.email}</span>
                <svg className="w-3.5 h-3.5 text-white/70 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
              </button>
              {(dropdownHover || dropdownPinned) && (
                <div className="absolute right-0 top-full w-52 pt-1 z-50">
                  <div className="bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">
                    {[
                      { id: 'profile',     label: 'Profile' },
                      { id: 'ingredients', label: 'Menu' },
                      { id: 'gallery',     label: 'Gallery' },
                      { id: 'days-off',    label: 'Days Off' },
                      { id: 'team',        label: 'Team' },
                      { id: 'broadcast',   label: 'Mailing List' },
                    ].map(item => (
                      <button
                        key={item.id}
                        onClick={() => { setActiveTab(item.id); setDropdownPinned(false); setDropdownHover(false); }}
                        className={`w-full text-left px-4 py-2.5 text-sm font-medium hover:bg-orange-50 transition ${activeTab === item.id ? 'text-[#ea580c]' : 'text-gray-700'}`}
                      >
                        {item.label}
                      </button>
                    ))}
                    <div className="border-t border-gray-100" />
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 transition"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Global search — mobile only, own full-width row below the logo/bell row */}
        <div className="sm:hidden px-4 pb-3">
          <GlobalSearchBox
            className="relative"
            globalSearch={globalSearch} setGlobalSearch={setGlobalSearch}
            searchLoading={searchLoading} searchResults={searchResults} setSearchResults={setSearchResults}
            setActiveTab={setActiveTab} setSelectedQuote={setSelectedQuote}
          />
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">

        {/* Tab row — hidden for dropdown sections */}
        {!['profile', 'days-off', 'team', 'ingredients', 'gallery', 'broadcast'].includes(activeTab) && (
          <div className="flex border-b border-gray-200 gap-1 overflow-x-auto mb-6">
            {[
              { id: 'overview',  label: 'Overview' },
              { id: 'quotes',    label: 'Quotes' },
              { id: 'invoices',  label: 'Invoices' },
              { id: 'events',    label: 'Events' },
              { id: 'customers', label: 'Customers' },
              { id: 'expenses',  label: 'Expenses' },
            ].map(t => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-5 py-3 font-semibold text-sm whitespace-nowrap border-b-2 -mb-px transition ${activeTab === t.id ? 'border-[#ea580c] text-[#ea580c]' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* ── OVERVIEW TAB ───────────────────────────────────────────────── */}
        {activeTab === 'overview' && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <StatCard label="New Orders"     value={stats.new}            color="text-blue-600"  alert={stats.new > 0} onClick={() => { setActiveTab('invoices'); setTimeout(() => document.getElementById('order-requests')?.scrollIntoView({ behavior: 'smooth' }), 100); }} onRefresh={fetchQuotes} />
              <StatCard label="Total Quotes"   value={stats.total}          color="text-[#ea580c]" onClick={() => { setActiveTab('quotes'); setStatusFilter('all'); }} onRefresh={fetchQuotes} />
              <StatCard label="Total Invoices" value={invoiceStats.total}   color="text-green-600" onClick={() => setActiveTab('invoices')} onRefresh={loadSearchData} />
              <StatCard label="Past Due"       value={invoiceStats.pastDue} color="text-red-600"   onClick={() => setActiveTab('invoices')} onRefresh={loadSearchData} />
            </div>

            <CalendarTab bookings={bookings} setBookings={setBookings} />
          </>
        )}

        {/* ── PROFILE SECTION ────────────────────────────────────────────── */}
        {activeTab === 'profile' && (
          <div className="max-w-xl space-y-6">
            <button onClick={() => setActiveTab('overview')} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#ea580c] font-medium mb-2 transition">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
              Back to Dashboard
            </button>
            <h2 className="text-xl font-bold text-[#1f140f]">Profile</h2>
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wide block mb-1">Admin Email</label>
                <p className="text-gray-800 font-medium">{user?.email}</p>
              </div>
              <div className="border-t border-gray-100 pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-700 font-medium">Change email</span>
                  <button className="text-xs text-gray-400 border border-gray-200 px-3 py-1.5 rounded-lg cursor-not-allowed" disabled>Coming soon</button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-700 font-medium">Change password</span>
                  <button className="text-xs text-gray-400 border border-gray-200 px-3 py-1.5 rounded-lg cursor-not-allowed" disabled>Coming soon</button>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
              <h3 className="text-sm font-bold text-gray-700 mb-4">Square Environment</h3>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-800">{squareEnv === 'production' ? 'Live Mode' : 'Sandbox Mode'}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{squareEnv === 'production' ? 'Real invoices sent to customers.' : 'Test invoices only — no real charges.'}</p>
                </div>
                <button
                  onClick={() => squareEnv === 'production' ? doToggleSquareEnv() : setSquareConfirm(true)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-bold border transition ${
                    squareEnv === 'production'
                      ? 'bg-red-50 text-red-700 border-red-300 hover:bg-red-100'
                      : 'bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  {squareEnv === 'production' ? <><IconZap cls="w-3.5 h-3.5" /> LIVE</> : <><IconFlask cls="w-3.5 h-3.5" /> Sandbox</>}
                </button>
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-gray-700">Payment Instructions</h3>
                <p className="text-xs text-gray-400 mt-0.5">Shown to customers on order requests and invoices — editable without code.</p>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Venmo Handle</label>
                <input type="text" value={paymentSettings.venmo_handle}
                  onChange={e => setPaymentSettings(p => ({ ...p, venmo_handle: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Zelle Contact</label>
                <input type="text" value={paymentSettings.zelle_contact}
                  onChange={e => setPaymentSettings(p => ({ ...p, zelle_contact: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Check Payable To</label>
                <input type="text" value={paymentSettings.check_payable_to}
                  onChange={e => setPaymentSettings(p => ({ ...p, check_payable_to: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Deposit / Balance Disclaimer</label>
                <textarea rows={3} value={paymentSettings.deposit_balance_disclaimer}
                  onChange={e => setPaymentSettings(p => ({ ...p, deposit_balance_disclaimer: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c] resize-none" />
                <p className="text-xs text-gray-400 mt-1">Shown on step 4 of the order form before submit.</p>
              </div>
              <button onClick={savePaymentSettings} disabled={paymentSettingsSaving}
                className="bg-[#ea580c] text-white px-5 py-2 rounded-lg font-semibold text-sm hover:bg-[#c2410c] transition disabled:opacity-50">
                {paymentSettingsSaving ? 'Saving…' : 'Save Payment Instructions'}
              </button>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-gray-700">Package Pricing</h3>
                <p className="text-xs text-gray-400 mt-0.5">Per-guest price for each on-site package — shown on the public quote form, marketing page, and invoice builder.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-bold text-gray-500 block mb-1">Basic ($/guest)</label>
                  <input type="number" step="0.01" min="0" value={paymentSettings.package_price_basic}
                    onChange={e => setPaymentSettings(p => ({ ...p, package_price_basic: e.target.value }))}
                    className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 block mb-1">Complete ($/guest)</label>
                  <input type="number" step="0.01" min="0" value={paymentSettings.package_price_complete}
                    onChange={e => setPaymentSettings(p => ({ ...p, package_price_complete: e.target.value }))}
                    className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 block mb-1">Supreme ($/guest)</label>
                  <input type="number" step="0.01" min="0" value={paymentSettings.package_price_supreme}
                    onChange={e => setPaymentSettings(p => ({ ...p, package_price_supreme: e.target.value }))}
                    className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
                </div>
              </div>
              <p className="text-xs text-gray-400">Changing a price here only affects new quotes going forward — existing quotes, invoices, and PDFs keep the price they were created with.</p>
              <button onClick={savePaymentSettings} disabled={paymentSettingsSaving}
                className="bg-[#ea580c] text-white px-5 py-2 rounded-lg font-semibold text-sm hover:bg-[#c2410c] transition disabled:opacity-50">
                {paymentSettingsSaving ? 'Saving…' : 'Save Package Prices'}
              </button>
            </div>
          </div>
        )}

        {/* ── DAYS OFF SECTION ───────────────────────────────────────────── */}
        {activeTab === 'days-off' && (
          <div className="max-w-xl space-y-4">
            <button onClick={() => setActiveTab('overview')} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#ea580c] font-medium mb-2 transition">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
              Back to Dashboard
            </button>
            <h2 className="text-xl font-bold text-[#1f140f]">Days Off</h2>
            <p className="text-sm text-gray-500">Block dates to prevent customers from booking on those days.</p>
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
              <BlockedDatesManager />
            </div>
          </div>
        )}

        {/* ── QUOTES TAB ─────────────────────────────────────────────────── */}
        {activeTab === 'quotes' && (
          <div>
            <div className="flex flex-col sm:flex-row justify-between gap-3 mb-5">
              <div className="flex gap-3 flex-wrap items-center">
                <select
                  value={statusFilter === 'archived' ? 'all' : statusFilter}
                  onChange={e => { setStatusFilter(e.target.value); setSelectedIds(new Set()); }}
                  className="p-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:border-[#ea580c]"
                >
                  <option value="all">All Statuses</option>
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="booked">Booked</option>
                  <option value="invoice_sent">Invoice Sent</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="completed">Completed</option>
                  <option value="lead">Lead</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <button
                  onClick={() => { setStatusFilter(f => f === 'archived' ? 'all' : 'archived'); setSelectedIds(new Set()); }}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition ${statusFilter === 'archived' ? 'bg-[#ea580c] text-white border-[#ea580c]' : 'bg-white text-[#ea580c] border-[#ea580c] hover:bg-orange-50'}`}
                >
                  {statusFilter === 'archived' ? 'Showing Archived' : 'Archived'}
                </button>
                <div className="flex items-center gap-1">
                  <label className="text-xs text-gray-500 font-medium">From</label>
                  <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                    className="p-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:border-[#ea580c]" />
                </div>
                <div className="flex items-center gap-1">
                  <label className="text-xs text-gray-500 font-medium">To</label>
                  <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
                    className="p-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:border-[#ea580c]" />
                </div>
                {(dateFrom || dateTo) && (
                  <button onClick={() => { setDateFrom(''); setDateTo(''); }} className="text-xs text-gray-400 hover:text-red-500 transition">Clear dates</button>
                )}
                <button onClick={fetchQuotes} className="flex items-center gap-1 text-xs text-gray-500 hover:text-[#ea580c] border border-gray-200 rounded-lg px-3 py-2 hover:border-[#ea580c] transition">
                  <IconRefresh /> Refresh
                </button>
              </div>
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => setEmailModal({ type: 'broadcast' })}
                  disabled={selectedIds.size === 0}
                  className="flex items-center gap-1.5 bg-blue-600 text-white px-4 py-2 rounded-lg font-semibold text-sm hover:bg-blue-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <IconMail /> Broadcast ({selectedIds.size})
                </button>
                <button onClick={exportToCSV} className="bg-[#ea580c] text-white px-5 py-2 rounded-lg font-semibold text-sm hover:bg-[#c2410c] transition">
                  Export CSV
                </button>
              </div>
            </div>

            {quotesLoading ? (
              <p className="text-center text-gray-400 py-16">Loading quotes…</p>
            ) : (
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                {/* Mobile card list */}
                <div className="sm:hidden divide-y divide-gray-100">
                  {filteredQuotes.length === 0 ? (
                    <p className="text-center py-16 text-gray-400">No quotes match your filters.</p>
                  ) : filteredQuotes.map(q => (
                    <div
                      key={q.id}
                      className={`p-4 active:bg-orange-50 transition ${selectedIds.has(q.id) ? 'bg-blue-50' : ''}`}
                      onClick={() => setSelectedQuote(q)}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-start gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={selectedIds.has(q.id)}
                            onChange={() => toggleSelect(q.id)}
                            onClick={e => e.stopPropagation()}
                            className="accent-[#ea580c] w-4 h-4 mt-1 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 truncate">{q.customer_name}</p>
                            <p className="text-xs text-gray-400 truncate">{q.email}</p>
                          </div>
                        </div>
                        <span className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-bold ${STATUS_COLORS[q.status] || 'bg-gray-100 text-gray-600'}`}>
                          {(q.status || '').replace('_', ' ')}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-xs text-gray-600 pl-6">
                        <p><span className="text-gray-400">Date: </span>{q.event_date}</p>
                        <p><span className="text-gray-400">Guests: </span>{q.guest_count}</p>
                        <p className="truncate"><span className="text-gray-400">Package: </span>{q.package_name}</p>
                        <p className="font-bold text-gray-900">${parseFloat(q.total).toFixed(2)}</p>
                      </div>
                      {q.travel_fee_estimate != null && (
                        <p className="text-[11px] text-gray-500 pl-6 mt-0.5">Incl. ${parseFloat(q.travel_fee_estimate).toFixed(2)} travel fee</p>
                      )}
                      <p className="text-[10px] text-gray-400 font-mono pl-6 mt-1">{q.quote_id}</p>
                    </div>
                  ))}
                </div>

                {/* Desktop table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="p-4 w-10">
                          <input
                            type="checkbox"
                            checked={filteredQuotes.length > 0 && selectedIds.size === filteredQuotes.length}
                            onChange={toggleSelectAll}
                            className="accent-[#ea580c] w-4 h-4"
                          />
                        </th>
                        {['Quote ID','Customer','Event Date','Guests','Package','Total','Status'].map(h => (
                          <th key={h} className="text-left p-4 font-semibold text-gray-600 whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredQuotes.length === 0 ? (
                        <tr><td colSpan={8} className="text-center py-16 text-gray-400">No quotes match your filters.</td></tr>
                      ) : filteredQuotes.map(q => (
                        <tr
                          key={q.id}
                          className={`hover:bg-orange-50 cursor-pointer transition ${selectedIds.has(q.id) ? 'bg-blue-50' : ''}`}
                          onClick={() => setSelectedQuote(q)}
                        >
                          <td className="p-4" onClick={e => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={selectedIds.has(q.id)}
                              onChange={() => toggleSelect(q.id)}
                              className="accent-[#ea580c] w-4 h-4"
                            />
                          </td>
                          <td className="p-4 font-mono text-xs text-gray-500">{q.quote_id}</td>
                          <td className="p-4">
                            <p className="font-semibold text-gray-900">{q.customer_name}</p>
                            <p className="text-xs text-gray-400">{q.email}</p>
                          </td>
                          <td className="p-4 text-gray-700 whitespace-nowrap">{q.event_date}</td>
                          <td className="p-4 text-gray-700">{q.guest_count}</td>
                          <td className="p-4 text-gray-700">{q.package_name}</td>
                          <td className="p-4 font-bold text-gray-900">
                            ${parseFloat(q.total).toFixed(2)}
                            {q.travel_fee_estimate != null && (
                              <div className="text-[10px] font-normal text-gray-400">Incl. ${parseFloat(q.travel_fee_estimate).toFixed(2)} travel</div>
                            )}
                          </td>
                          <td className="p-4">
                            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${STATUS_COLORS[q.status] || 'bg-gray-100 text-gray-600'}`}>
                              {(q.status || '').replace('_', ' ')}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── MENU SECTION ───────────────────────────────────────────────── */}
        {activeTab === 'ingredients' && (
          <div className="space-y-4">
            <button onClick={() => setActiveTab('overview')} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#ea580c] font-medium transition">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
              Back to Dashboard
            </button>
            <MenuManager />
          </div>
        )}

        {/* ── GALLERY SECTION ────────────────────────────────────────────── */}
        {activeTab === 'gallery' && (
          <div className="space-y-4">
            <button onClick={() => setActiveTab('overview')} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#ea580c] font-medium transition">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
              Back to Dashboard
            </button>
            <GalleryManager />
          </div>
        )}

        {/* ── TEAM SECTION ───────────────────────────────────────────────── */}
        {activeTab === 'team' && (
          <div className="space-y-4">
            <button onClick={() => setActiveTab('overview')} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#ea580c] font-medium transition">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
              Back to Dashboard
            </button>
            <h2 className="text-xl font-bold text-[#1f140f]">Team</h2>
            <TeamTab />
          </div>
        )}

        {/* ── BROADCAST SECTION ──────────────────────────────────────────── */}
        {activeTab === 'broadcast' && (
          <div className="space-y-4">
            <button onClick={() => setActiveTab('overview')} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#ea580c] font-medium transition">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
              Back to Dashboard
            </button>
            <BroadcastSection
              showToast={showToast}
              bookings={bookings}
              onOpenProfile={(c) => { setCustomersJumpTo(c.id); setActiveTab('customers'); }}
              onOpenQuote={(q) => { setSelectedQuote(q); setActiveTab('quotes'); }}
              onOpenInvoice={(inv) => { setJumpToInvoiceId(inv.id); setActiveTab('invoices'); }}
              onOpenEvent={(b) => { setEventsJumpTo(b); setActiveTab('events'); }}
            />
          </div>
        )}

        {/* ── EVENTS TAB ─────────────────────────────────────────────────── */}
        {activeTab === 'events' && <EventsTab bookings={bookings} setBookings={setBookings} externalJumpTo={eventsJumpTo} />}

        {/* ── CUSTOMERS TAB ──────────────────────────────────────────────── */}
        {activeTab === 'customers' && (
          <CustomersTab
            bookings={bookings}
            onOpenQuote={(q) => { setSelectedQuote(q); setActiveTab('quotes'); }}
            onOpenInvoice={(inv) => { setJumpToInvoiceId(inv.id); setActiveTab('invoices'); }}
            onOpenEvent={(b) => { setEventsJumpTo(b); setActiveTab('events'); }}
            externalSelectId={customersJumpTo}
            onClearExternalSelect={() => setCustomersJumpTo(null)}
          />
        )}

        {/* ── EXPENSES TAB ───────────────────────────────────────────────── */}
        {activeTab === 'expenses' && <ExpensesTab />}

        {/* ── INVOICES TAB ───────────────────────────────────────────────── */}
        {activeTab === 'invoices' && (
          <InvoicesTab
            quotes={quotes}
            prefillQuote={prefillQuote}
            onClearPrefill={() => setPrefillQuote(null)}
            bookings={bookings}
            setBookings={setBookings}
            onScheduleAndNavigate={(booking) => {
              setEventsJumpTo(booking);
              setActiveTab('events');
            }}
            jumpToInvoiceId={jumpToInvoiceId}
            onClearJumpToInvoiceId={() => setJumpToInvoiceId(null)}
            onDismissOrderRequest={async (id) => {
              const { data: { session } } = await supabase.auth.getSession();
              if (!session) return;
              await fetch('/api/admin/quotes', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
                body: JSON.stringify({ id, archived: true }),
              });
              setQuotes(prev => prev.map(q => q.id === id ? { ...q, archived: true } : q));
            }}
          />
        )}
      </div>

      {/* ── Quote detail modal ────────────────────────────────────────────── */}
      {selectedQuote && (
        <QuoteModal
          quote={selectedQuote}
          onClose={() => setSelectedQuote(null)}
          onUpdateStatus={updateQuoteStatus}
          onUpdateNotes={updateQuoteNotes}
          onEmail={(q) => setEmailModal({ type: 'individual', quote: q })}
          onGenerateInvoice={(q) => {
            setSelectedQuote(null);
            setPrefillQuote(q);
            setActiveTab('invoices');
          }}
          onArchive={archiveQuote}
          onUnarchive={unarchiveQuote}
          onDelete={deleteQuote}
        />
      )}

      {/* ── Email compose modal ───────────────────────────────────────────── */}
      {emailModal && (
        <EmailModal
          type={emailModal.type}
          quote={emailModal.quote}
          selectedQuotes={selectedQuotes}
          onClose={() => setEmailModal(null)}
          onSent={() => showToast(emailModal.type === 'broadcast' ? `Broadcast sent to ${selectedQuotes.length} recipients.` : 'Email sent successfully.')}
        />
      )}

      {/* ── Notification panel ───────────────────────────────────────────── */}
      {notifPanelOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex justify-end" onClick={closeNotifPanel}>
          <div className="bg-white w-full max-w-md h-full overflow-y-auto shadow-2xl flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-gray-100 px-5 py-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-[#1f140f]">Notifications</h2>
                <button onClick={closeNotifPanel} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition">
                  <IconX />
                </button>
              </div>
              {notifications.length > 0 && (
                <label className="flex items-center gap-2 mt-3 cursor-pointer select-none">
                  <input type="checkbox" checked={allNotifsSelected} onChange={toggleSelectAllNotifs} className="w-4 h-4 accent-[#ea580c]" />
                  <span className="text-xs text-gray-500 font-semibold">Select all</span>
                </label>
              )}
            </div>

            {selectedNotifIds.size > 0 && (
              <div className="bg-orange-50 border-b border-orange-200 px-5 py-2.5 flex items-center gap-4">
                <span className="text-xs font-bold text-orange-700">{selectedNotifIds.size} selected</span>
                <button onClick={() => notifAction('markRead', selectedNotifTarget())} className="text-xs font-semibold text-gray-600 hover:text-[#ea580c] transition">Mark read</button>
                <button onClick={() => notifAction('markUnread', selectedNotifTarget())} className="text-xs font-semibold text-gray-600 hover:text-[#ea580c] transition">Mark unread</button>
                <button onClick={() => confirmClearNotifs(selectedNotifTarget())} className="text-xs font-semibold text-red-600 hover:text-red-800 transition">Clear</button>
              </div>
            )}

            <div className="flex-1 divide-y divide-gray-100">
              {notifications.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-12">No notifications yet.</p>
              ) : notifications.map(n => (
                <div key={n.id} className={`flex items-start gap-3 px-5 py-4 hover:bg-gray-50 transition ${!n.read ? 'bg-blue-50/40' : ''}`}>
                  <input
                    type="checkbox"
                    checked={selectedNotifIds.has(n.id)}
                    onChange={() => toggleSelectNotif(n.id)}
                    className="w-4 h-4 mt-1 accent-[#ea580c] shrink-0"
                  />
                  <button
                    onClick={() => { closeNotifPanel(); openNotifTarget(n); }}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-semibold ${!n.read ? 'text-gray-900' : 'text-gray-600'}`}>{n.title}</p>
                        {n.body && <p className="text-xs text-gray-500 mt-0.5">{n.body}</p>}
                        <p className="text-[10px] text-gray-300 mt-1">{new Date(n.created_at).toLocaleString()}</p>
                      </div>
                      {!n.read && <span className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />}
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => notifAction(n.read ? 'markUnread' : 'markRead', [n.id])}
                      className="text-[11px] font-semibold text-gray-400 hover:text-[#ea580c] transition px-1.5 py-1 rounded"
                      title={n.read ? 'Mark unread' : 'Mark read'}
                    >
                      {n.read ? 'Unread' : 'Read'}
                    </button>
                    <button
                      onClick={() => confirmClearNotifs([n.id])}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-600 transition"
                      title="Delete"
                    >
                      <IconTrash cls="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Square LIVE confirm dialog ────────────────────────────────────── */}
      {squareConfirm && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-8 max-w-sm w-full shadow-2xl">
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <IconWarning cls="w-6 h-6 text-red-600" />
            </div>
            <h3 className="text-lg font-bold text-[#1f140f] text-center mb-2">Switch to Square LIVE?</h3>
            <p className="text-sm text-gray-600 text-center mb-6">
              Real invoices and payment emails will be sent to customers. This affects all Square operations.
            </p>
            <div className="flex gap-3">
              <button
                onClick={doToggleSquareEnv}
                disabled={squareLoading}
                className="flex-1 bg-red-600 text-white py-3 rounded-xl font-bold hover:bg-red-700 transition disabled:opacity-50"
              >
                {squareLoading ? 'Switching…' : 'Yes, Switch to LIVE'}
              </button>
              <button
                onClick={() => setSquareConfirm(false)}
                className="flex-1 border border-gray-200 text-gray-600 py-3 rounded-xl font-semibold hover:bg-gray-50 transition"
              >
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

// ── Sub-components ────────────────────────────────────────────────────────────

function BroadcastSection({ showToast, bookings = [], onOpenProfile, onOpenQuote, onOpenInvoice, onOpenEvent }) {
  const [customers, setCustomers]   = useState([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [subject, setSubject]       = useState('');
  const [bodyMode, setBodyMode]     = useState('message');
  const [message, setMessage]       = useState('');
  const [imageFile, setImageFile]   = useState(null);
  const [imageAlt, setImageAlt]     = useState('');
  const [sending, setSending]       = useState(false);
  const [uploading, setUploading]   = useState(false);
  const [showSubscribers, setShowSubscribers] = useState(false);
  const [showHistory, setShowHistory]     = useState(false);
  const [history, setHistory]             = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyLoaded, setHistoryLoaded]   = useState(false);
  const [addQuery, setAddQuery]     = useState('');
  const [addEmail, setAddEmail]     = useState('');
  const [adding, setAdding]         = useState(false);
  const [previewCustomer, setPreviewCustomer] = useState(null);
  const [viewBroadcast, setViewBroadcast]     = useState(null);

  const subscribers = customers.filter(c => c.mailing_list);
  const subCount = subscribers.length;

  const loadCustomers = async () => {
    setLoadingCustomers(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setLoadingCustomers(false); return; }
    const res = await fetch('/api/admin/customers', { headers: { Authorization: `Bearer ${session.access_token}` } });
    const data = await res.json();
    setCustomers(Array.isArray(data) ? data : []);
    setLoadingCustomers(false);
  };

  useEffect(() => { loadCustomers(); }, []);

  const loadHistory = async () => {
    setLoadingHistory(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setLoadingHistory(false); return; }
    const res = await fetch('/api/admin/broadcast', { headers: { Authorization: `Bearer ${session.access_token}` } });
    const data = await res.json();
    setHistory(Array.isArray(data) ? data : []);
    setLoadingHistory(false);
    setHistoryLoaded(true);
  };

  const toggleHistory = () => {
    setShowHistory(s => !s);
    if (!historyLoaded) loadHistory();
  };

  const patchMailingList = async (id, value) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch('/api/admin/customers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ id, mailing_list: value }),
    });
    if (!res.ok) { const b = await res.json().catch(() => ({})); alert(b.error || 'Update failed.'); return; }
    setCustomers(prev => prev.map(c => c.id === id ? { ...c, mailing_list: value } : c));
  };

  const removeSubscriber = (c) => {
    if (!window.confirm(`Remove ${c.name || c.email} from the mailing list?`)) return;
    patchMailingList(c.id, false);
  };

  const addExisting = (c) => {
    patchMailingList(c.id, true);
    setAddQuery('');
  };

  const addByEmail = async () => {
    if (!addEmail.trim()) return;
    setAdding(true);
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch('/api/admin/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ email: addEmail.trim() }),
    });
    const body = await res.json().catch(() => ({}));
    setAdding(false);
    if (!res.ok) { alert(body.error || 'Failed to add subscriber.'); return; }
    setAddEmail('');
    loadCustomers();
  };

  const addSearchResults = addQuery.trim()
    ? customers.filter(c => !c.mailing_list && [c.name, c.email].some(v => v?.toLowerCase().includes(addQuery.toLowerCase()))).slice(0, 8)
    : [];

  const customerLatestQuote   = (c) => [...(c.quotes || [])].sort((a, b) => b.created_at?.localeCompare(a.created_at))[0];
  const customerLatestInvoice = (c) => [...(c.invoices || [])].sort((a, b) => b.created_at?.localeCompare(a.created_at))[0];
  const customerLatestBooking = (c) => {
    const invoiceIds = new Set((c.invoices || []).map(i => i.id));
    return bookings.filter(b => b.invoice_id && invoiceIds.has(b.invoice_id)).sort((a, b) => b.event_date?.localeCompare(a.event_date))[0];
  };

  const handleSend = async () => {
    if (!subject.trim()) { alert('Subject is required.'); return; }
    if (bodyMode === 'message' && !message.trim()) { alert('Message body is required.'); return; }
    if (bodyMode === 'image' && !imageFile) { alert('Please select an image to upload.'); return; }
    if (!window.confirm(`Send to ${subCount ?? '?'} subscribers?`)) return;
    setSending(true);
    try {
      let imageUrl = null;
      if (bodyMode === 'image' && imageFile) {
        setUploading(true);
        const ext = imageFile.name.split('.').pop();
        const path = `broadcast-${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('broadcast-images')
          .upload(path, imageFile, { contentType: imageFile.type, upsert: true });
        setUploading(false);
        if (upErr) { alert('Image upload failed: ' + upErr.message); setSending(false); return; }
        const { data: { publicUrl } } = supabase.storage.from('broadcast-images').getPublicUrl(path);
        imageUrl = publicUrl;
      }
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('/api/admin/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({
          subject,
          mode: bodyMode,
          message: bodyMode === 'message' ? message : undefined,
          imageUrl: bodyMode === 'image' ? imageUrl : undefined,
          altText: imageAlt || undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) { alert('Broadcast failed: ' + (body.error || 'Unknown error')); setSending(false); return; }
      showToast(`Broadcast sent to ${body.count} subscribers.`);
      setSubject(''); setMessage(''); setImageFile(null); setImageAlt('');
      if (historyLoaded) loadHistory();
    } catch (e) {
      alert('Broadcast error: ' + e.message);
    }
    setSending(false);
  };

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#1f140f]">Mailing List</h2>
        <p className="text-sm text-gray-500 mt-1">
          Sending to <span className="font-semibold text-[#1f140f]">{loadingCustomers ? '…' : subCount}</span> subscribers
        </p>
      </div>

      <div>
        <label className="text-xs font-bold text-gray-500 block mb-1.5">SUBJECT</label>
        <input
          type="text"
          value={subject}
          onChange={e => setSubject(e.target.value)}
          placeholder="Subject line…"
          className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]"
        />
      </div>

      <div>
        <label className="text-xs font-bold text-gray-500 block mb-2">MESSAGE TYPE</label>
        <div className="flex gap-2 mb-4">
          {[{ id: 'message', label: 'Write Message' }, { id: 'image', label: 'Upload Image' }].map(m => (
            <button
              key={m.id}
              onClick={() => setBodyMode(m.id)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold border transition ${bodyMode === m.id ? 'bg-[#ea580c] text-white border-[#ea580c]' : 'bg-white text-gray-600 border-gray-300 hover:border-[#ea580c] hover:text-[#ea580c]'}`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {bodyMode === 'message' ? (
          <textarea
            rows={6}
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Write your message here…"
            className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c] resize-none"
          />
        ) : (
          <div className="space-y-3">
            <div>
              <label className="text-xs font-bold text-gray-500 block mb-1.5">IMAGE FILE</label>
              <input
                type="file"
                accept="image/*"
                onChange={e => setImageFile(e.target.files?.[0] || null)}
                className="w-full text-sm text-gray-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-orange-50 file:text-[#ea580c] hover:file:bg-orange-100"
              />
              {imageFile && <p className="text-xs text-gray-400 mt-1">{imageFile.name}</p>}
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 block mb-1.5">ALT TEXT (optional)</label>
              <input
                type="text"
                value={imageAlt}
                onChange={e => setImageAlt(e.target.value)}
                placeholder="Image description for accessibility…"
                className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]"
              />
            </div>
          </div>
        )}
      </div>

      <button
        onClick={handleSend}
        disabled={sending || uploading || subCount === 0}
        className="bg-[#ea580c] text-white px-6 py-3 rounded-xl font-bold hover:bg-[#c2410c] transition disabled:opacity-50"
      >
        {uploading ? 'Uploading image…' : sending ? 'Sending…' : 'Send Broadcast'}
      </button>

      {/* ── Subscribers panel ─────────────────────────────────────────────── */}
      <div className="border border-gray-200 rounded-xl overflow-hidden">
        <button
          onClick={() => setShowSubscribers(s => !s)}
          className="w-full flex items-center justify-between px-5 py-3 bg-gray-50 hover:bg-gray-100 transition"
        >
          <span className="text-sm font-bold text-[#1f140f]">Subscribers ({subCount})</span>
          <svg className={`w-4 h-4 text-gray-400 transition-transform ${showSubscribers ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
        </button>

        {showSubscribers && (
          <div className="p-5 space-y-4">
            {/* Add subscriber */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-500 block">ADD SUBSCRIBER</label>
              <div className="relative">
                <input
                  type="text"
                  value={addQuery}
                  onChange={e => setAddQuery(e.target.value)}
                  placeholder="Search existing customers by name or email…"
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]"
                />
                {addSearchResults.length > 0 && (
                  <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                    {addSearchResults.map(c => (
                      <button
                        key={c.id}
                        onClick={() => addExisting(c)}
                        className="w-full text-left px-3 py-2 hover:bg-orange-50 text-sm flex justify-between items-center"
                      >
                        <span className="font-medium text-gray-800">{c.name}</span>
                        <span className="text-gray-400 text-xs">{c.email}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={addEmail}
                  onChange={e => setAddEmail(e.target.value)}
                  placeholder="…or add by email"
                  className="flex-1 p-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]"
                />
                <button
                  onClick={addByEmail}
                  disabled={adding || !addEmail.trim()}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#1f140f] text-white hover:bg-black transition disabled:opacity-50"
                >
                  {adding ? 'Adding…' : 'Add'}
                </button>
              </div>
            </div>

            {/* Subscriber list */}
            <div className="divide-y divide-gray-100 border border-gray-100 rounded-lg overflow-hidden">
              {loadingCustomers ? (
                <p className="text-sm text-gray-400 p-4 text-center">Loading…</p>
              ) : subscribers.length === 0 ? (
                <p className="text-sm text-gray-400 p-4 text-center">No subscribers yet.</p>
              ) : subscribers.map(c => (
                <div key={c.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <button onClick={() => setPreviewCustomer(c)} className="text-left flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-800 hover:text-[#ea580c] transition truncate">{c.name}</p>
                    <p className="text-xs text-gray-400 truncate">{c.email}</p>
                  </button>
                  <button
                    onClick={() => removeSubscriber(c)}
                    className="shrink-0 text-xs font-semibold text-red-600 border border-red-200 hover:bg-red-50 px-3 py-1.5 rounded-lg transition"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Sent History panel ────────────────────────────────────────────── */}
      <div className="border border-gray-200 rounded-xl overflow-hidden">
        <button
          onClick={toggleHistory}
          className="w-full flex items-center justify-between px-5 py-3 bg-gray-50 hover:bg-gray-100 transition"
        >
          <span className="text-sm font-bold text-[#1f140f]">Sent History</span>
          <svg className={`w-4 h-4 text-gray-400 transition-transform ${showHistory ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
        </button>

        {showHistory && (
          <div className="divide-y divide-gray-100">
            {loadingHistory ? (
              <p className="text-sm text-gray-400 p-4 text-center">Loading…</p>
            ) : history.length === 0 ? (
              <p className="text-sm text-gray-400 p-4 text-center">No broadcasts sent yet.</p>
            ) : history.map(h => (
              <button
                key={h.id}
                onClick={() => setViewBroadcast(h)}
                className="w-full text-left px-4 py-3 hover:bg-gray-50 transition"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-gray-800 truncate">{h.subject}</p>
                  <span className="shrink-0 text-xs font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">{h.recipient_count} sent</span>
                </div>
                <p className="text-xs text-gray-400 mt-0.5">
                  {new Date(h.sent_at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  {h.mode === 'image' ? ' · Image' : ''}
                </p>
                {h.preview && <p className="text-xs text-gray-500 mt-1 truncate">{h.preview}</p>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Subscriber profile preview modal ─────────────────────────────── */}
      {previewCustomer && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setPreviewCustomer(null)}>
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#1f140f]">{previewCustomer.name}</h3>
                {previewCustomer.email && <p className="text-sm text-gray-500">{previewCustomer.email}</p>}
                {previewCustomer.phone && <p className="text-sm text-gray-500">{previewCustomer.phone}</p>}
              </div>
              <button onClick={() => setPreviewCustomer(null)} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition"><IconX /></button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs text-gray-500">
              <div className="bg-gray-50 rounded-lg p-2"><p className="font-bold text-gray-800 text-sm">{previewCustomer.quotes?.length ?? 0}</p>Quotes</div>
              <div className="bg-gray-50 rounded-lg p-2"><p className="font-bold text-gray-800 text-sm">{previewCustomer.invoices?.length ?? 0}</p>Invoices</div>
              <div className="bg-gray-50 rounded-lg p-2"><p className="font-bold text-gray-800 text-sm">{bookings.filter(b => new Set((previewCustomer.invoices||[]).map(i=>i.id)).has(b.invoice_id)).length}</p>Events</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => { onOpenProfile?.(previewCustomer); setPreviewCustomer(null); }}
                className="text-sm font-semibold text-white bg-[#ea580c] hover:bg-[#c2410c] px-3 py-2 rounded-lg transition"
              >
                Open Profile
              </button>
              <button
                onClick={() => { const q = customerLatestQuote(previewCustomer); if (q) { onOpenQuote?.(q); setPreviewCustomer(null); } else alert('No quotes for this customer.'); }}
                className="text-sm font-semibold text-gray-700 border border-gray-300 hover:bg-gray-50 px-3 py-2 rounded-lg transition"
              >
                Quotes
              </button>
              <button
                onClick={() => { const inv = customerLatestInvoice(previewCustomer); if (inv) { onOpenInvoice?.(inv); setPreviewCustomer(null); } else alert('No invoices for this customer.'); }}
                className="text-sm font-semibold text-gray-700 border border-gray-300 hover:bg-gray-50 px-3 py-2 rounded-lg transition"
              >
                Invoices
              </button>
              <button
                onClick={() => { const b = customerLatestBooking(previewCustomer); if (b) { onOpenEvent?.(b); setPreviewCustomer(null); } else alert('No events for this customer.'); }}
                className="text-sm font-semibold text-gray-700 border border-gray-300 hover:bg-gray-50 px-3 py-2 rounded-lg transition"
              >
                Events
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Broadcast detail modal ─────────────────────────────────────────── */}
      {viewBroadcast && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setViewBroadcast(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Broadcast</p>
                <h3 className="text-base font-bold text-gray-800 break-words">{viewBroadcast.subject}</h3>
              </div>
              <button onClick={() => setViewBroadcast(null)} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            <div className="px-6 py-4 flex items-center gap-4 text-xs text-gray-500 border-b border-gray-100">
              <span>{new Date(viewBroadcast.sent_at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
              <span className="font-semibold text-gray-700">{viewBroadcast.recipient_count} recipients</span>
              <span className="bg-gray-100 px-2 py-0.5 rounded-full font-medium">{viewBroadcast.mode === 'image' ? 'Image' : 'Message'}</span>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
              {viewBroadcast.image_url ? (
                <>
                  <img
                    src={viewBroadcast.image_url}
                    alt={viewBroadcast.preview || 'Broadcast image'}
                    className="w-full rounded-lg object-contain max-h-72"
                  />
                  <a
                    href={viewBroadcast.image_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#ea580c] hover:underline"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                    Open image
                  </a>
                  {viewBroadcast.preview && (
                    <p className="text-xs text-gray-500 italic">{viewBroadcast.preview}</p>
                  )}
                </>
              ) : viewBroadcast.mode === 'image' ? (
                <p className="text-sm text-gray-400 italic">Image URL not stored for this broadcast.</p>
              ) : viewBroadcast.preview ? (
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{viewBroadcast.preview}</p>
              ) : (
                <p className="text-sm text-gray-400 italic">No preview stored for this broadcast.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function GlobalSearchBox({ className, globalSearch, setGlobalSearch, searchLoading, searchResults, setSearchResults, setActiveTab, setSelectedQuote }) {
  return (
    <div className={className}>
      <div className="flex items-center gap-2 bg-white/20 hover:bg-white/30 focus-within:bg-white/30 focus-within:ring-2 focus-within:ring-white/50 rounded-xl px-3 py-2 transition">
        <svg className="w-4 h-4 text-white shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
        <input
          type="text"
          placeholder="Search quotes, customers, invoices…"
          value={globalSearch}
          onChange={e => setGlobalSearch(e.target.value)}
          onBlur={() => setTimeout(() => { setSearchResults(null); setGlobalSearch(''); }, 200)}
          className="bg-transparent w-full text-sm focus:outline-none placeholder-white/70 text-white"
        />
        {searchLoading && <span className="text-xs text-white/60 shrink-0">…</span>}
      </div>
      {searchResults && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-xl border border-gray-200 shadow-xl z-50 overflow-hidden">
          {searchResults.quotes.length === 0 && searchResults.customers.length === 0 && searchResults.invoices.length === 0 ? (
            <p className="text-sm text-gray-400 px-4 py-3">No results found.</p>
          ) : (
            <>
              {searchResults.quotes.length > 0 && (
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-4 pt-3 pb-1">Quotes</p>
                  {searchResults.quotes.map(q => (
                    <button key={q.id} onMouseDown={() => { setActiveTab('quotes'); setSelectedQuote(q); setSearchResults(null); setGlobalSearch(''); }} className="w-full text-left px-4 py-2 hover:bg-orange-50 flex justify-between items-center text-sm">
                      <span className="font-medium text-gray-800">{q.customer_name}</span>
                      <span className="text-xs text-gray-400 font-mono">{q.quote_id}</span>
                    </button>
                  ))}
                </div>
              )}
              {searchResults.customers.length > 0 && (
                <div className="border-t border-gray-100">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-4 pt-3 pb-1">Customers</p>
                  {searchResults.customers.map(c => (
                    <button key={c.id} onMouseDown={() => { setActiveTab('customers'); setSearchResults(null); setGlobalSearch(''); }} className="w-full text-left px-4 py-2 hover:bg-orange-50 flex justify-between items-center text-sm">
                      <span className="font-medium text-gray-800">{c.name}</span>
                      <span className="text-xs text-gray-400">{c.email}</span>
                    </button>
                  ))}
                </div>
              )}
              {searchResults.invoices.length > 0 && (
                <div className="border-t border-gray-100">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-4 pt-3 pb-1">Invoices</p>
                  {searchResults.invoices.map(i => (
                    <button key={i.id} onMouseDown={() => { setActiveTab('invoices'); setSearchResults(null); setGlobalSearch(''); }} className="w-full text-left px-4 py-2 hover:bg-orange-50 flex justify-between items-center text-sm">
                      <span className="font-medium text-gray-800">{i.customers?.name || '—'}</span>
                      <span className="text-xs text-gray-400 font-mono">{i.invoice_number}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, color, onClick, onRefresh, alert }) {
  return (
    <div
      className={`rounded-xl shadow-sm p-5 cursor-pointer hover:shadow-md transition ${alert ? 'bg-red-50 border border-red-200 hover:border-red-300' : 'bg-white border border-gray-200 hover:border-[#ea580c]'}`}
      onClick={onClick}
      title={`Click to filter by ${label}`}
    >
      <div className="flex justify-between items-start mb-1">
        <p className={`text-xs font-semibold uppercase tracking-wide ${alert ? 'text-red-400' : 'text-gray-400'}`}>{label}</p>
        <button
          onClick={e => { e.stopPropagation(); onRefresh(); }}
          className={`transition p-0.5 rounded ${alert ? 'text-red-300 hover:text-red-600' : 'text-gray-300 hover:text-[#ea580c]'}`}
          title="Refresh"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>
        </button>
      </div>
      <p className={`text-3xl font-bold ${alert ? 'text-red-700' : color}`}>{value}</p>
    </div>
  );
}

function IngredientSection({ title, items, onToggle }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100">
        <h3 className="font-bold text-base text-[#1f140f]">{title}</h3>
      </div>
      <div className="divide-y divide-gray-100">
        {items.length === 0 && <p className="text-center text-gray-400 py-8 text-sm">No {title.toLowerCase()} in database.</p>}
        {items.map(item => (
          <div key={item.id} className="flex justify-between items-center px-6 py-4 hover:bg-gray-50">
            <div className="flex items-center gap-3">
              <span className="font-medium text-gray-800">{item.name}</span>
              {item.is_premium && <span className="bg-orange-100 text-orange-700 text-xs px-2 py-0.5 rounded-full font-bold">Premium</span>}
              {item.surcharge > 0 && <span className="text-xs text-gray-400">+${Number(item.surcharge).toFixed(2)}/guest</span>}
            </div>
            <label className="relative inline-flex items-center cursor-pointer select-none">
              <input type="checkbox" checked={item.is_active} onChange={() => onToggle(item.id, item.is_active)} className="sr-only peer" />
              <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:bg-[#ea580c] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full peer-checked:after:border-white" />
              <span className={`ml-3 text-sm font-medium ${item.is_active ? 'text-green-600' : 'text-gray-400'}`}>
                {item.is_active ? 'Active' : 'Hidden'}
              </span>
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}

function QuoteModal({ quote, onClose, onUpdateStatus, onUpdateNotes, onEmail, onGenerateInvoice, onArchive, onUnarchive, onDelete }) {
  const [notes, setNotes]             = useState(quote.admin_notes || '');
  const [saving, setSaving]           = useState(false);
  const [saved, setSaved]             = useState(false);
  const [localStatus, setLocalStatus] = useState(quote.status || 'new');

  const saveNotes = async () => {
    setSaving(true);
    await onUpdateNotes(quote.id, notes);
    setSaving(false); setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleStatusChange = (newStatus) => {
    setLocalStatus(newStatus);
    onUpdateStatus(quote.id, newStatus);
  };

  const meats  = [quote.meat_1, quote.meat_2, quote.meat_3, quote.meat_4].filter(m => m && m !== 'None').join(', ');
  const addOns = [
    quote.guac    && 'Guacamole',
    quote.hotdogs && 'LA Street Dogs',
    quote.elotes  && 'Elotes',
    quote.esquites && 'Esquites',
    quote.aguas_qty && `${quote.aguas_qty}x Aguas`,
  ].filter(Boolean).join(', ') || 'None';

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl w-full max-w-2xl max-h-[95vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex justify-between items-start">
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">Quote</p>
            <h2 className="text-xl font-bold text-[#1f140f]">{quote.quote_id}</h2>
            <p className="text-xs text-gray-400">{new Date(quote.created_at).toLocaleString()}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition">
            <IconX />
          </button>
        </div>

        {/* Action bar */}
        <div className="px-6 py-3 border-b border-gray-100 bg-gray-50 flex flex-wrap items-center gap-2">
          <button
            onClick={() => onGenerateInvoice(quote)}
            className="flex items-center gap-1.5 text-sm font-semibold text-white bg-[#ea580c] hover:bg-[#c2410c] px-3 py-1.5 rounded-lg transition"
          >
            <IconZap /> Generate Invoice
          </button>
          <select
            value={localStatus}
            onChange={e => handleStatusChange(e.target.value)}
            className="text-sm border border-gray-200 rounded-lg py-1.5 px-2 bg-white focus:outline-none focus:border-[#ea580c]"
          >
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="booked">Booked</option>
            <option value="invoice_sent">Invoice Sent</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="lead">Lead</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <button
            onClick={() => onEmail(quote)}
            className="flex items-center gap-1.5 text-sm font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition"
          >
            <IconMail /> Email
          </button>
          {quote.archived ? (
            <>
              <button
                onClick={() => onUnarchive(quote.id)}
                className="flex items-center gap-1.5 text-sm font-semibold text-[#ea580c] border border-[#ea580c] hover:bg-orange-50 px-3 py-1.5 rounded-lg transition ml-auto"
              >
                <IconArchive /> Unarchive
              </button>
              <button
                onClick={() => onDelete(quote.id)}
                className="flex items-center gap-1.5 text-sm font-semibold text-red-600 border border-red-300 hover:bg-red-50 px-3 py-1.5 rounded-lg transition"
              >
                Delete
              </button>
            </>
          ) : (
            <button
              onClick={() => onArchive(quote.id)}
              className="flex items-center gap-1.5 text-sm font-semibold text-gray-500 bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-lg transition ml-auto"
            >
              <IconArchive /> Archive
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          <span className={`px-3 py-1 rounded-full text-sm font-bold ${STATUS_COLORS[localStatus] || 'bg-gray-100 text-gray-600'}`}>
            {localStatus.replace('_', ' ')}
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <Field label="Customer"    value={quote.customer_name} />
            <Field label="Email"       value={quote.email} />
            <Field label="Phone"       value={quote.phone} />
            <Field label="Event Date"  value={quote.event_date} />
            {quote.event_zip ? <Field label="Event ZIP" value={quote.event_zip} /> : <Field label="City" value={quote.event_city} />}
            <Field label="Guests"      value={quote.guest_count} />
            <Field label="Package"     value={`${quote.package_name} ($${quote.package_price}/guest)`} />
            <Field label="Contact"     value={`${quote.contact_time} · ${quote.contact_method}`} />
          </div>

          <div className="bg-gray-50 rounded-xl p-4 text-sm space-y-2">
            <Field label="Proteins"   value={meats} />
            <Field label="Add-Ons"    value={addOns} />
            {quote.aguas_qty > 0 && quote.agua_flavors && <Field label="Aguas Flavors" value={quote.agua_flavors} />}
            {quote.comments && <Field label="Comments" value={quote.comments} />}
          </div>

          <div className="border-t border-gray-100 pt-4 text-sm space-y-1">
            <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>${parseFloat(quote.subtotal).toFixed(2)}</span></div>
            {quote.travel_fee_estimate != null ? (
              <div className="flex justify-between text-gray-600">
                <span>Travel Fee{quote.travel_fee_basis === 'flat_oc' ? ' (OC flat)' : quote.travel_fee_basis === 'mileage' ? ' (mileage)' : ''}</span>
                <span>${parseFloat(quote.travel_fee_estimate).toFixed(2)}</span>
              </div>
            ) : quote.travel_fee_basis === 'unavailable' && (
              <div className="flex justify-between text-amber-600 font-semibold">
                <span>Travel Fee</span><span>Could not calculate — add manually</span>
              </div>
            )}
            <div className="flex justify-between text-gray-600"><span>Est. Tax (7.75%)</span><span>${parseFloat(quote.tax).toFixed(2)}</span></div>
            <div className="flex justify-between font-bold text-base text-[#1f140f] pt-1 border-t border-gray-100">
              <span>Est. Total</span><span className="text-[#ea580c]">${parseFloat(quote.total).toFixed(2)}</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">Admin Notes</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={3}
              placeholder="Follow-up reminders, deposit info…"
              className="w-full p-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-[#ea580c] resize-none"
            />
            <button
              onClick={saveNotes}
              disabled={saving}
              className="mt-2 bg-[#ea580c] text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-[#c2410c] transition disabled:opacity-70"
            >
              {saving ? 'Saving…' : saved ? 'Saved' : 'Save Notes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <span className="text-xs font-bold text-gray-400 uppercase tracking-wide block">{label}</span>
      <span className="text-gray-800">{value || '—'}</span>
    </div>
  );
}

function TeamTab() {
  const [members, setMembers]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [form, setForm]         = useState(null);
  const [saving, setSaving]     = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [scheduleLinkCopied, setScheduleLinkCopied] = useState(false);

  // Member events modal
  const [memberEventsFor, setMemberEventsFor] = useState(null);
  const [memberEvents, setMemberEvents]       = useState([]);
  const [memberEventsLoading, setMemberEventsLoading] = useState(false);

  const openMemberEvents = async (m) => {
    setMemberEventsFor(m);
    setMemberEventsLoading(true);
    const { data } = await supabase
      .from('event_staff_assignments')
      .select('*, bookings(id, event_date, event_time, status, invoices(invoice_number, customers(name)))')
      .eq('staff_member_id', m.id)
      .order('event_date', { ascending: false });
    const filtered = (data || []).filter(a =>
      ['confirmed', 'completed'].includes(a.bookings?.status)
    );
    setMemberEvents(filtered);
    setMemberEventsLoading(false);
  };

  const copyScheduleLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/schedule`).then(() => {
      setScheduleLinkCopied(true);
      setTimeout(() => setScheduleLinkCopied(false), 2000);
    });
  };

  useEffect(() => { loadMembers(); }, []);

  const loadMembers = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('staff_members').select('id, name, email, phone, username, is_active').order('name');
    setMembers(data || []);
    setLoading(false);
  };

  const openAdd  = () => setForm({ name: '', email: '', phone: '', username: '', password: '', is_active: true });
  const openEdit = (m) => setForm({ ...m, password: '' });
  const closeForm = () => setForm(null);

  const handleSave = async () => {
    if (!form.name?.trim()) { alert('Full name is required.'); return; }
    if (!form.id && !form.password?.trim()) { alert('Password is required for new team members.'); return; }
    setSaving(true);
    const payload = {
      name:      form.name.trim(),
      email:     form.email?.trim()    || null,
      phone:     form.phone?.trim()    || null,
      username:  form.username?.trim().toLowerCase() || null,
      is_active: form.is_active !== false,
    };
    if (form.password?.trim()) {
      const bcrypt = (await import('bcryptjs')).default;
      payload.password_hash = await bcrypt.hash(form.password.trim(), 10);
    }
    const cols = 'id, name, email, phone, username, is_active';
    if (form.id) {
      const { data, error } = await supabase.from('staff_members').update(payload).eq('id', form.id).select(cols).single();
      if (error) { alert(`Save failed: ${error.message}`); setSaving(false); return; }
      if (data) setMembers(prev => prev.map(m => m.id === data.id ? data : m).sort((a, b) => a.name.localeCompare(b.name)));
    } else {
      const { data, error } = await supabase.from('staff_members').insert(payload).select(cols).single();
      if (error) { alert(`Save failed: ${error.message}`); setSaving(false); return; }
      if (data) setMembers(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
    }
    setSaving(false);
    setForm(null);
  };

  const handleDelete = async (id) => {
    await supabase.from('staff_members').delete().eq('id', id);
    setMembers(prev => prev.filter(m => m.id !== id));
    setDeleteId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-sm text-gray-500">
          Manage your catering crew. Each member gets a username &amp; password to view their schedule.{' '}
          <a href="/schedule" target="_blank" rel="noopener noreferrer" className="text-[#ea580c] font-semibold hover:underline">Here</a> is the team portal.
        </p>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={copyScheduleLink}
            className={`flex items-center gap-1.5 text-xs font-semibold border px-3 py-2 rounded-lg transition ${scheduleLinkCopied ? 'border-green-400 text-green-700 bg-green-50' : 'border-gray-300 text-gray-600 hover:border-[#ea580c] hover:text-[#ea580c]'}`}
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
            {scheduleLinkCopied ? 'Copied!' : 'Copy Link'}
          </button>
          {form === null && (
            <button onClick={openAdd} className="bg-[#ea580c] text-white px-5 py-2.5 rounded-lg font-semibold text-sm hover:bg-[#c2410c] transition">
              + Add Team Member
            </button>
          )}
        </div>
      </div>

      {form !== null && (
        <div className="bg-white rounded-xl border-2 border-[#ea580c] shadow-md p-6">
          <h3 className="font-bold text-[#1f140f] mb-5 text-base">{form.id ? 'Edit Team Member' : 'Add Team Member'}</h3>
          <div className="grid sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="text-xs font-bold text-gray-500 block mb-1">Full Name *</label>
              <input type="text" placeholder="e.g. Maria Lopez" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" autoFocus />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 block mb-1">Email</label>
              <input type="email" placeholder="email@example.com" value={form.email || ''} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 block mb-1">Phone</label>
              <input type="tel" placeholder="(555) 000-0000" value={form.phone || ''} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 block mb-1">Username <span className="text-gray-400 font-normal">(used to sign in at /schedule)</span></label>
              <input type="text" autoComplete="off" placeholder="e.g. maria.lopez" value={form.username || ''} onChange={e => setForm(f => ({ ...f, username: e.target.value.toLowerCase() }))} className="w-full p-3 border border-gray-300 rounded-lg text-sm font-mono focus:outline-none focus:border-[#ea580c]" />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-gray-500 block mb-1">Password{form.id && <span className="text-gray-400 font-normal"> (leave blank to keep existing)</span>}</label>
              <input type="password" autoComplete="new-password" placeholder={form.id ? 'Enter new password to change' : 'Set a password'} value={form.password || ''} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
            </div>
          </div>
          <label className="flex items-center gap-3 mb-5 cursor-pointer select-none">
            <div className="relative inline-flex items-center">
              <input type="checkbox" checked={form.is_active !== false} onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))} className="sr-only peer" />
              <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:bg-[#ea580c] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full peer-checked:after:border-white" />
            </div>
            <span className="text-sm font-medium text-gray-700">Active <span className="text-gray-400 font-normal">(inactive members won't appear in the scheduling dropdown)</span></span>
          </label>
          <div className="flex gap-3">
            <button onClick={handleSave} disabled={saving} className="bg-[#ea580c] text-white px-6 py-2.5 rounded-lg font-semibold text-sm hover:bg-[#c2410c] transition disabled:opacity-60">{saving ? 'Saving…' : form.id ? 'Save Changes' : 'Add Member'}</button>
            <button onClick={closeForm} className="px-6 py-2.5 rounded-lg font-semibold text-sm border border-gray-200 text-gray-600 hover:bg-gray-50 transition">Cancel</button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-center text-gray-400 py-16">Loading team…</p>
      ) : members.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-12 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          </div>
          <p className="text-gray-500 font-semibold mb-1">No team members yet.</p>
          <p className="text-gray-400 text-sm">Click "Add Team Member" to get started.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {members.map(m => (
            <div key={m.id} className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex flex-col">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <p className="font-bold text-[#1f140f] text-base leading-tight">{m.name}</p>
                  <span className="inline-block mt-1.5 text-xs bg-orange-100 text-[#ea580c] font-bold px-2 py-0.5 rounded-full">Team Member</span>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${m.is_active ? 'bg-green-400' : 'bg-gray-300'}`} title={m.is_active ? 'Active' : 'Inactive'} />
              </div>
              <div className="space-y-1.5 text-sm text-gray-600 mt-2 flex-1">
                {m.email && (
                  <p className="flex items-center gap-2 truncate">
                    <span className="text-gray-400 shrink-0"><IconMail cls="w-3.5 h-3.5" /></span>
                    <span className="truncate">{m.email}</span>
                  </p>
                )}
                {m.phone && (
                  <p className="flex items-center gap-2">
                    <span className="text-gray-400 shrink-0"><IconPhone cls="w-3.5 h-3.5" /></span>
                    {m.phone}
                  </p>
                )}
                {m.username && (
                  <p className="flex items-center gap-2">
                    <span className="text-gray-400 shrink-0"><IconKey cls="w-3.5 h-3.5" /></span>
                    <span className="font-mono text-xs">{m.username}</span>
                  </p>
                )}
                {!m.email && !m.phone && !m.username && (
                  <p className="text-gray-400 text-xs italic">No contact info</p>
                )}
              </div>
              <div className="flex gap-2 mt-4 pt-4 border-t border-gray-100">
                <button onClick={() => openMemberEvents(m)} className="flex-1 text-sm font-semibold text-gray-600 border border-gray-200 hover:bg-gray-50 py-2 rounded-lg transition">Events</button>
                <button onClick={() => openEdit(m)} className="flex-1 text-sm font-semibold text-[#ea580c] border border-[#ea580c]/40 hover:bg-orange-50 py-2 rounded-lg transition">Edit</button>
                <button onClick={() => setDeleteId(m.id)} className="flex-1 text-sm font-semibold text-red-600 border border-red-200 hover:bg-red-50 py-2 rounded-lg transition">Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {deleteId && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-sm">
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            </div>
            <h3 className="text-lg font-bold text-[#1f140f] text-center mb-2">Delete Team Member?</h3>
            <p className="text-sm text-gray-500 text-center mb-6">This will permanently remove them and unassign them from all scheduled events.</p>
            <div className="flex gap-3">
              <button onClick={() => handleDelete(deleteId)} className="flex-1 bg-red-600 text-white py-3 rounded-xl font-bold hover:bg-red-700 transition">Delete</button>
              <button onClick={() => setDeleteId(null)} className="flex-1 border border-gray-200 text-gray-600 py-3 rounded-xl font-semibold hover:bg-gray-50 transition">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {memberEventsFor && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
          onClick={() => setMemberEventsFor(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[85vh] flex flex-col"
            onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between rounded-t-2xl">
              <div>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Team Member</p>
                <h3 className="text-lg font-bold text-[#1f140f]">{memberEventsFor.name}</h3>
              </div>
              <button onClick={() => setMemberEventsFor(null)} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            <div className="overflow-y-auto flex-1 px-6 py-4">
              {memberEventsLoading ? (
                <p className="text-center text-gray-400 py-8">Loading…</p>
              ) : memberEvents.length === 0 ? (
                <p className="text-center text-gray-400 py-8 text-sm">No confirmed or completed events found.</p>
              ) : (
                <div className="space-y-2">
                  {memberEvents.map(a => {
                    const b = a.bookings;
                    const status = b?.status || '';
                    const badgeCls = status === 'confirmed' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600';
                    return (
                      <div key={a.id} className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-gray-800">{b?.invoices?.customers?.name || 'Unnamed'}</p>
                            <p className="text-xs text-gray-500 mt-0.5">{b?.event_date || '—'}</p>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-bold capitalize shrink-0 ${badgeCls}`}>{status}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
