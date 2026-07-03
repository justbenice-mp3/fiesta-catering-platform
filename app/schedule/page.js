'use client';
import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';

const SESSION_KEY = 'st_staff_session';

function format12h(t) {
  if (!t) return '';
  const parts = t.split(':');
  const h = parseInt(parts[0], 10);
  const m = parts[1] || '00';
  const ampm = h >= 12 ? 'PM' : 'AM';
  return `${((h % 12) || 12)}:${m} ${ampm}`;
}

function addMinutes(timeStr, minutes) {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':').map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

const BOOKING_STATUS_BADGE = {
  confirmed:   'bg-green-100 text-green-800',
  completed:   'bg-gray-100 text-gray-600',
  tentative:   'bg-blue-100 text-blue-700',
  cancelled:   'bg-gray-100 text-gray-400',
  rescheduled: 'bg-amber-100 text-amber-700',
};

function IconBell({cls='w-5 h-5', unread=0}) {
  return (
    <span className="relative">
      <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"/>
      </svg>
      {unread > 0 && (
        <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </span>
  );
}
function IconX({cls='w-5 h-5'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
}
function IconCheck({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>;
}
function IconMapPin({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>;
}
function IconChevronRight({cls='w-5 h-5'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>;
}
function IconChevronLeft({cls='w-5 h-5'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>;
}

export default function StaffSchedule() {
  const [staff, setStaff]       = useState(null);
  const [session, setSession]   = useState(null);
  const [shifts, setShifts]     = useState([]);
  const [initializing, setInitializing] = useState(true);

  // Login / forgot-password form
  const [loginMode, setLoginMode]       = useState('login');
  const [username, setUsername]         = useState('');
  const [password, setPassword]         = useState('');
  const [loginError, setLoginError]     = useState('');
  const [loggingIn, setLoggingIn]       = useState(false);
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotLoading, setForgotLoading]   = useState(false);
  const [forgotDone, setForgotDone]         = useState(false);

  // Shift detail modal
  const [selectedShift, setSelectedShift] = useState(null);
  const [markingDone, setMarkingDone]     = useState(false);
  const [markedDone, setMarkedDone]       = useState(new Set());

  // Shift history collapsible
  const [historyOpen, setHistoryOpen]     = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState([]);
  const [bellOpen, setBellOpen]           = useState(false);
  const bellRef = useRef(null);
  const unreadCount = notifications.filter(n => !n.read).length;

  // ── Restore session on mount ──────────────────────────────────────────────
  useEffect(() => {
    const stored = localStorage.getItem(SESSION_KEY);
    if (!stored) { setInitializing(false); return; }
    try {
      const { staffId, sessionToken } = JSON.parse(stored);
      fetch('/api/schedule/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staffId, token: sessionToken }),
      }).then(async r => {
        if (r.ok) {
          const d = await r.json();
          setStaff(d.staff);
          setSession({ staffId: d.staff.id, sessionToken });
          setShifts(d.shifts || []);
          loadNotifications(d.staff.id, sessionToken);
        } else {
          localStorage.removeItem(SESSION_KEY);
        }
        setInitializing(false);
      }).catch(() => { localStorage.removeItem(SESSION_KEY); setInitializing(false); });
    } catch {
      localStorage.removeItem(SESSION_KEY);
      setInitializing(false);
    }
  }, []);

  // ── Realtime subscriptions ─────────────────────────────────────────────────
  useEffect(() => {
    if (!staff || !session || !supabase) return;
    const { staffId, sessionToken } = session;

    const ch = supabase.channel(`staff-rt-${staffId}`)
      // Staff notifications → update bell
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'staff_notifications' }, payload => {
        if (payload.new.staff_member_id === staffId) {
          setNotifications(prev => [payload.new, ...prev]);
        }
      })
      // Assignments → reload shifts if this member is affected
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event_staff_assignments' }, payload => {
        const row = payload.new || payload.old;
        if (row?.staff_member_id === staffId) {
          fetch('/api/schedule/session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ staffId, token: sessionToken }),
          }).then(r => r.ok ? r.json() : null).then(d => {
            if (d) setShifts(d.shifts || []);
          });
        }
      })
      // Booking updates → update in place
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bookings' }, payload => {
        setShifts(prev => prev.map(s => {
          if (s.bookings?.id === payload.new.id) return { ...s, bookings: { ...s.bookings, ...payload.new } };
          return s;
        }));
        if (selectedShift?.bookings?.id === payload.new.id) {
          setSelectedShift(prev => prev ? { ...prev, bookings: { ...prev.bookings, ...payload.new } } : prev);
        }
      })
      .subscribe();

    return () => supabase.removeChannel(ch);
  }, [staff, session]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Click outside bell ────────────────────────────────────────────────────
  useEffect(() => {
    const handler = e => { if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // ── Auth helpers ──────────────────────────────────────────────────────────
  const loadNotifications = async (staffId, token) => {
    try {
      const r = await fetch('/api/schedule/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staffId, token }),
      });
      if (r.ok) setNotifications(await r.json());
    } catch {}
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) { setLoginError('Please enter your username and password.'); return; }
    setLoggingIn(true); setLoginError('');
    const res = await fetch('/api/schedule/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.trim(), password }),
    });
    const data = await res.json();
    if (!res.ok) { setLoginError(data.error || 'Login failed.'); setLoggingIn(false); return; }
    const sess = { staffId: data.staff.id, sessionToken: data.staff.sessionToken };
    localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    setStaff({ id: data.staff.id, name: data.staff.name });
    setSession(sess);
    setShifts(data.shifts || []);
    loadNotifications(data.staff.id, data.staff.sessionToken);
    setLoggingIn(false);
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    if (!forgotUsername.trim()) return;
    setForgotLoading(true);
    await fetch('/api/schedule/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: forgotUsername.trim() }),
    });
    setForgotLoading(false);
    setForgotDone(true);
  };

  const handleLogout = () => {
    localStorage.removeItem(SESSION_KEY);
    setStaff(null); setSession(null); setShifts([]);
    setSelectedShift(null); setNotifications([]);
    setUsername(''); setPassword(''); setLoginError('');
    setLoginMode('login'); setForgotDone(false);
  };

  const markAllRead = async () => {
    if (!session) return;
    await fetch('/api/schedule/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ staffId: session.staffId, token: session.sessionToken, action: 'mark_read' }),
    });
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  // ── Shift actions ─────────────────────────────────────────────────────────
  const handleMarkDone = async (shift) => {
    const bookingId = shift.bookings?.id;
    if (!bookingId) { alert('No booking linked to this shift yet.'); return; }
    setMarkingDone(true);
    const res = await fetch('/api/schedule/mark-done', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ staffId: session.staffId, token: session.sessionToken, bookingId }),
    });
    const data = await res.json();
    if (res.ok) {
      setMarkedDone(prev => new Set([...prev, bookingId]));
      setShifts(prev => prev.map(s =>
        s.bookings?.id === bookingId
          ? { ...s, bookings: { ...s.bookings, status: 'completed', completed_at: data.completed_at } }
          : s
      ));
      if (selectedShift?.bookings?.id === bookingId) {
        setSelectedShift(prev => ({ ...prev, bookings: { ...prev.bookings, status: 'completed', completed_at: data.completed_at } }));
      }
    } else {
      alert(data.error || 'Failed to mark as done.');
    }
    setMarkingDone(false);
  };

  // ── Loading splash ────────────────────────────────────────────────────────
  if (initializing) {
    return (
      <div className="min-h-screen bg-[#fffaf5] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-[#ea580c] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // ── Login screen ──────────────────────────────────────────────────────────
  if (!staff) {
    return (
      <div className="min-h-screen bg-[#fffaf5] flex items-center justify-center px-4">
        <div className="bg-white rounded-2xl shadow-xl border border-[#fce7d2] p-10 w-full max-w-sm">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-[#ea580c]/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-[#ea580c]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-[#1f140f]">Staff Schedule</h1>
            <p className="text-gray-500 text-sm mt-2">Sign in to view your upcoming shifts.</p>
          </div>

          {loginMode === 'login' ? (
            <>
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-[#1f140f] mb-2">Username</label>
                  <input type="text" autoComplete="username" placeholder="your.username" value={username}
                    onChange={e => { setUsername(e.target.value); setLoginError(''); }}
                    className="w-full p-4 border-2 border-[#fce7d2] rounded-xl focus:outline-none focus:border-[#ea580c]" autoFocus />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#1f140f] mb-2">Password</label>
                  <input type="password" autoComplete="current-password" placeholder="••••••••" value={password}
                    onChange={e => { setPassword(e.target.value); setLoginError(''); }}
                    className="w-full p-4 border-2 border-[#fce7d2] rounded-xl focus:outline-none focus:border-[#ea580c]" />
                </div>
                {loginError && <p className="text-red-500 text-sm text-center font-semibold">{loginError}</p>}
                <button type="submit" disabled={loggingIn || !username.trim() || !password}
                  className="w-full bg-[#ea580c] text-white py-4 rounded-xl font-bold text-lg hover:bg-[#c2410c] transition disabled:opacity-50">
                  {loggingIn ? 'Signing in…' : 'View My Schedule'}
                </button>
              </form>
              <div className="text-center mt-5">
                <button onClick={() => { setLoginMode('forgot'); setForgotUsername(username); }}
                  className="text-sm text-[#ea580c] hover:underline">Forgot your password?</button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {forgotDone ? (
                <div className="bg-green-50 border border-green-200 rounded-xl p-5 text-center">
                  <p className="text-green-800 font-semibold">Your manager has been notified.</p>
                  <p className="text-green-600 text-sm mt-1">They will reset your password shortly.</p>
                </div>
              ) : (
                <form onSubmit={handleForgot} className="space-y-4">
                  <p className="text-sm text-gray-600 text-center">Enter your username and we'll notify your manager.</p>
                  <div>
                    <label className="block text-sm font-bold text-[#1f140f] mb-2">Username</label>
                    <input type="text" placeholder="your.username" value={forgotUsername}
                      onChange={e => setForgotUsername(e.target.value)}
                      className="w-full p-4 border-2 border-[#fce7d2] rounded-xl focus:outline-none focus:border-[#ea580c]" autoFocus />
                  </div>
                  <button type="submit" disabled={forgotLoading || !forgotUsername.trim()}
                    className="w-full bg-[#ea580c] text-white py-4 rounded-xl font-bold text-lg hover:bg-[#c2410c] transition disabled:opacity-50">
                    {forgotLoading ? 'Sending…' : 'Notify Manager'}
                  </button>
                </form>
              )}
              <div className="text-center">
                <button onClick={() => { setLoginMode('login'); setForgotDone(false); setForgotUsername(''); }}
                  className="text-sm text-gray-400 hover:text-gray-600">← Back to login</button>
              </div>
            </div>
          )}
          <p className="text-center text-xs text-gray-400 mt-6">Fiesta Catering Co. — Staff Portal</p>
        </div>
      </div>
    );
  }

  // ── Shifts view ───────────────────────────────────────────────────────────
  const today = new Date().toISOString().split('T')[0];
  const nowMins = new Date().getHours() * 60 + new Date().getMinutes();

  const upcomingShifts = shifts.filter(s =>
    s.event_date >= today && s.bookings?.status === 'confirmed'
  );
  const historyShifts = shifts.filter(s =>
    s.event_date < today ||
    ['completed', 'cancelled', 'rescheduled'].includes(s.bookings?.status)
  ).sort((a, b) => b.event_date.localeCompare(a.event_date));

  const canMarkDone = (shift) => {
    if (shift.event_date < today) return true;
    if (shift.event_date === today) {
      const b = shift.bookings;
      const endTime = b?.event_time ? addMinutes(b.event_time, b.duration_minutes || 180) : null;
      if (!endTime) return true;
      const [eh, em] = endTime.split(':').map(Number);
      return nowMins >= eh * 60 + em;
    }
    return false;
  };

  return (
    <div className="min-h-screen bg-[#fffaf5]">
      <header className="bg-[#1f140f] text-white px-6 py-4 flex justify-between items-center">
        <div>
          <p className="text-sm text-gray-400">Staff Schedule</p>
          <h1 className="text-xl font-bold text-[#ea580c]">{staff.name}</h1>
          <p className="text-xs text-gray-300">Team Member</p>
        </div>
        <div className="flex items-center gap-4">
          {/* Notification bell */}
          <div className="relative" ref={bellRef}>
            <button
              onClick={() => { setBellOpen(o => !o); if (!bellOpen && unreadCount > 0) markAllRead(); }}
              className="text-gray-300 hover:text-white transition p-1"
            >
              <IconBell cls="w-6 h-6" unread={unreadCount} />
            </button>
            {bellOpen && (
              <div className="fixed left-4 right-4 top-24 sm:absolute sm:left-auto sm:right-0 sm:top-10 sm:w-80 bg-white rounded-xl shadow-2xl border border-gray-200 z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                  <p className="font-bold text-sm text-gray-800">Notifications</p>
                  <button onClick={() => setBellOpen(false)} className="text-gray-400 hover:text-gray-700"><IconX cls="w-4 h-4" /></button>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-6">No notifications yet.</p>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y divide-gray-100">
                    {notifications.map(n => (
                      <div key={n.id} className={`px-4 py-3 ${n.read ? 'bg-white' : 'bg-orange-50'}`}>
                        <p className="text-sm font-semibold text-gray-800">{n.title}</p>
                        {n.body && <p className="text-xs text-gray-500 mt-0.5">{n.body}</p>}
                        <p className="text-[10px] text-gray-400 mt-1">{new Date(n.created_at).toLocaleString()}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <button onClick={handleLogout}
            className="text-sm text-gray-400 hover:text-white border border-gray-600 hover:border-gray-400 px-4 py-2 rounded-lg transition">
            Sign Out
          </button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-6 py-10">
        <h2 className="text-2xl font-bold text-[#1f140f] mb-6">Your Upcoming Shifts</h2>

        {upcomingShifts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#fce7d2] shadow-sm p-10 text-center">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <p className="text-gray-500 font-semibold">No upcoming shifts scheduled.</p>
            <p className="text-gray-400 text-sm mt-1">Check back later or contact your manager.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {upcomingShifts.map(shift => {
              const isToday = shift.event_date === today;
              const dateObj = new Date(shift.event_date + 'T00:00:00');
              const formatted = dateObj.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
              const booking = shift.bookings;
              const bookingId = booking?.id;
              const isDone = bookingId && markedDone.has(bookingId);
              const showComplete = canMarkDone(shift) && !isDone && booking?.status !== 'completed';
              return (
                <div key={shift.id}
                  className={`bg-white rounded-2xl border-2 shadow-sm p-6 cursor-pointer hover:border-[#ea580c] transition ${isToday ? 'border-[#ea580c]' : 'border-[#fce7d2]'}`}
                  onClick={() => setSelectedShift(shift)}
                >
                  {isToday && (
                    <div className="inline-block bg-[#ea580c] text-white text-xs font-bold px-3 py-1 rounded-full mb-3">Today</div>
                  )}
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-bold text-[#1f140f] text-lg">{formatted}</p>
                      {(shift.start_time || shift.end_time) && (
                        <p className="text-sm text-gray-500 mt-1">
                          Time: <span className="font-semibold text-gray-700">
                            {format12h(shift.start_time)} – {format12h(shift.end_time)}
                          </span>
                        </p>
                      )}
                      {booking?.address && (
                        <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                          <IconMapPin cls="w-3 h-3 flex-shrink-0" />
                          {booking.address}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0 ml-4">
                      <div className="bg-orange-50 rounded-xl p-3 text-center">
                        <p className="text-2xl font-bold text-[#ea580c]">{dateObj.getDate()}</p>
                        <p className="text-xs font-bold text-[#ea580c]">{dateObj.toLocaleDateString('en-US', { month: 'short' })}</p>
                      </div>
                      <IconChevronRight cls="w-5 h-5 text-gray-400" />
                    </div>
                  </div>
                  {showComplete && (
                    <div className="mt-4 pt-4 border-t border-gray-100" onClick={e => e.stopPropagation()}>
                      <button
                        onClick={() => handleMarkDone(shift)}
                        disabled={markingDone}
                        className="w-full bg-green-600 text-white text-sm font-bold py-2.5 rounded-xl hover:bg-green-700 transition disabled:opacity-50"
                      >
                        {markingDone ? 'Marking…' : 'Event Complete'}
                      </button>
                    </div>
                  )}
                  {(isDone || booking?.status === 'completed') && (
                    <div className="mt-4 pt-4 border-t border-gray-100">
                      <p className="text-sm font-semibold text-green-700 flex items-center gap-2">
                        <IconCheck cls="w-4 h-4" /> Event marked as completed
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ── Shift History ──────────────────────────────────────────────────── */}
        {historyShifts.length > 0 && (
          <div className="mt-10">
            <button
              onClick={() => setHistoryOpen(o => !o)}
              className="flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-gray-800 transition mb-3"
            >
              <svg className={`w-4 h-4 transition-transform ${historyOpen ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
              Shift History ({historyShifts.length})
            </button>
            {historyOpen && (
              <div className="space-y-3">
                {historyShifts.map(shift => {
                  const dateObj = new Date(shift.event_date + 'T00:00:00');
                  const formatted = dateObj.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
                  const booking = shift.bookings;
                  const status = booking?.status || 'unknown';
                  const badgeCls = BOOKING_STATUS_BADGE[status] || 'bg-gray-100 text-gray-500';
                  return (
                    <div key={shift.id}
                      className="bg-white rounded-xl border border-gray-200 shadow-sm px-4 py-3 cursor-pointer hover:border-gray-400 transition flex items-center justify-between gap-3"
                      onClick={() => setSelectedShift(shift)}
                    >
                      <div>
                        <p className="font-semibold text-sm text-gray-800">{formatted}</p>
                        {booking?.address && (
                          <p className="text-xs text-gray-400 mt-0.5 truncate max-w-xs">{booking.address}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold capitalize ${badgeCls}`}>{status}</span>
                        <IconChevronRight cls="w-4 h-4 text-gray-400" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="mt-10 text-center">
          <p className="text-xs text-gray-400">Fiesta Catering Co. · Questions? Contact your manager.</p>
        </div>
      </div>

      {/* ── Shift detail modal ─────────────────────────────────────────────────── */}
      {selectedShift && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedShift(null)}>
          <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}>

            {/* Modal header */}
            <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center gap-3 rounded-t-2xl z-10">
              <button onClick={() => setSelectedShift(null)} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition">
                <IconChevronLeft />
              </button>
              <div className="flex-1">
                <p className="text-xs text-gray-400 font-bold uppercase tracking-wide">Shift Detail</p>
                <p className="font-bold text-[#1f140f]">
                  {new Date(selectedShift.event_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                </p>
                {selectedShift.bookings?.invoices?.customers?.name && (
                  <p className="text-sm text-[#ea580c] font-semibold mt-0.5">{selectedShift.bookings.invoices.customers.name}</p>
                )}
              </div>
              <button onClick={() => setSelectedShift(null)} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition">
                <IconX />
              </button>
            </div>

            <div className="p-6 space-y-5">

              {/* Event info grid */}
              <section className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase">Date</p>
                    <p className="font-semibold text-gray-800">{selectedShift.event_date}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase">Event Time</p>
                    <p className="font-semibold text-gray-800">
                      {selectedShift.bookings?.event_time ? (
                        <>
                          {format12h(selectedShift.bookings.event_time)}
                          {selectedShift.bookings.duration_minutes
                            ? ` – ${format12h(addMinutes(selectedShift.bookings.event_time, selectedShift.bookings.duration_minutes))}`
                            : ''}
                        </>
                      ) : '—'}
                    </p>
                  </div>
                  {selectedShift.bookings?.duration_minutes && (
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Duration</p>
                      <p className="font-semibold text-gray-800">
                        {(selectedShift.bookings.duration_minutes / 60).toFixed(1).replace('.0','').replace('.5',' ½')} hrs
                      </p>
                    </div>
                  )}
                  {(selectedShift.start_time || selectedShift.end_time) && (
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Your Shift</p>
                      <p className="font-semibold text-gray-800">
                        {format12h(selectedShift.start_time)} – {format12h(selectedShift.end_time)}
                      </p>
                    </div>
                  )}
                  {selectedShift.bookings?.invoices?.invoice_number && (
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Invoice</p>
                      <p className="font-semibold text-gray-800">{selectedShift.bookings.invoices.invoice_number}</p>
                    </div>
                  )}
                </div>

                {selectedShift.bookings?.address && (
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Address</p>
                    <a
                      href={`https://maps.google.com/?q=${encodeURIComponent(selectedShift.bookings.address)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 text-blue-600 hover:underline font-medium text-sm"
                    >
                      <IconMapPin cls="w-4 h-4 flex-shrink-0" />
                      {selectedShift.bookings.address}
                    </a>
                  </div>
                )}

                {selectedShift.bookings?.invoices?.customers && (
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Customer</p>
                    <p className="text-sm font-semibold text-gray-800">{selectedShift.bookings.invoices.customers.name}</p>
                    {selectedShift.bookings.invoices.customers.email && (
                      <p className="text-xs text-gray-500">{selectedShift.bookings.invoices.customers.email}</p>
                    )}
                    {selectedShift.bookings.invoices.customers.phone && (
                      <p className="text-xs text-gray-500">{selectedShift.bookings.invoices.customers.phone}</p>
                    )}
                  </div>
                )}
              </section>

              {/* Invoice summary */}
              {selectedShift.bookings?.invoices?.line_items?.length > 0 && (
                <section>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Order Summary</p>
                  <div className="bg-gray-50 rounded-lg p-3 space-y-1">
                    {selectedShift.bookings.invoices.line_items.map((item, i) => (
                      <div key={i} className="flex justify-between text-xs text-gray-700">
                        <span>{item.description}{item.qty > 1 ? ` ×${item.qty}` : ''}</span>
                        <span>${((item.qty || 0) * (item.unit_price || 0)).toFixed(2)}</span>
                      </div>
                    ))}
                    <div className="border-t border-gray-200 pt-1 mt-1 flex justify-between text-xs font-bold text-[#ea580c]">
                      <span>Total</span>
                      <span>${parseFloat(selectedShift.bookings.invoices.total || 0).toFixed(2)}</span>
                    </div>
                  </div>
                </section>
              )}

              {/* Manager note — team-wide, visually distinct (blue) from the personal note (amber) below */}
              {selectedShift.bookings?.manager_note && (
                <section>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">TEAM NOTE</p>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3">
                    <p className="text-sm text-gray-800 whitespace-pre-wrap">{selectedShift.bookings.manager_note}</p>
                  </div>
                </section>
              )}

              {/* Note for you (private, this staff member only) */}
              {selectedShift.staff_note && (
                <section>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">NOTE FOR YOU</p>
                  <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
                    <p className="text-sm text-gray-800 whitespace-pre-wrap">{selectedShift.staff_note}</p>
                  </div>
                </section>
              )}

              {/* Mark done button */}
              {(() => {
                const booking = selectedShift.bookings;
                const bookingId = booking?.id;
                const isDone = bookingId && markedDone.has(bookingId);
                if (isDone || booking?.status === 'completed') {
                  return (
                    <div className="border-t border-gray-100 pt-5">
                      <p className="text-sm font-semibold text-green-700 flex items-center gap-2">
                        <IconCheck cls="w-4 h-4" /> Event marked as completed
                        {booking?.completed_at && (
                          <span className="text-xs text-green-600 font-normal">
                            — {new Date(booking.completed_at).toLocaleString()}
                          </span>
                        )}
                      </p>
                    </div>
                  );
                }
                if (canMarkDone(selectedShift)) {
                  return (
                    <div className="border-t border-gray-100 pt-5">
                      <button
                        onClick={() => handleMarkDone(selectedShift)}
                        disabled={markingDone}
                        className="w-full bg-green-600 text-white text-sm font-bold py-3 rounded-xl hover:bg-green-700 transition disabled:opacity-50"
                      >
                        {markingDone ? 'Marking…' : 'Event Complete'}
                      </button>
                      <p className="text-xs text-gray-400 text-center mt-2">Only you can mark your own events done.</p>
                    </div>
                  );
                }
                return null;
              })()}

            </div>
          </div>
        </div>
      )}
    </div>
  );
}
