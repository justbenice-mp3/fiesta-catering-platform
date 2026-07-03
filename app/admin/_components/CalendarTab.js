'use client';
import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import BlockedDatesManager from './BlockedDatesManager';

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY_LABELS  = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

function format12h(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  return `${((h % 12) || 12)}:${String(m).padStart(2,'0')} ${ampm}`;
}

function addMinutes(timeStr, minutes) {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':').map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function IconX({cls='w-5 h-5'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
}
function IconWarning({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01"/></svg>;
}
function IconCheck({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>;
}
function IconMapPin({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>;
}
function IconCalendar({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>;
}
function IconMail({cls='w-4 h-4'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="2,7 12,13 22,7"/></svg>;
}
function IconChevronLeft({cls='w-5 h-5'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>;
}

const BOOKING_STATUS_COLORS = {
  confirmed:  'bg-green-100 text-green-800',
  completed:  'bg-gray-200 text-gray-600',
};

export default function CalendarTab({ bookings = [], setBookings }) {
  const today    = new Date().toISOString().split('T')[0];
  const [viewDate, setViewDate]           = useState(() => new Date());
  const [selectedDate, setSelectedDate]   = useState(null);
  const [selectedBooking, setSelectedBooking] = useState(null);

  const [blockedDates, setBlockedDates]   = useState([]);
  const [allStaff, setAllStaff]           = useState([]);
  const [dateAssignments, setDateAssignments] = useState({});
  const [addStaffId, setAddStaffId]       = useState('');
  const [addStart, setAddStart]           = useState('');
  const [addEnd, setAddEnd]               = useState('');
  const [addStaffNote, setAddStaffNote]   = useState('');
  const [addingStaff, setAddingStaff]     = useState(false);
  const [editAssignId, setEditAssignId]       = useState(null);
  const [editAssignStart, setEditAssignStart] = useState('');
  const [editAssignEnd, setEditAssignEnd]     = useState('');
  const [editAssignNote, setEditAssignNote]   = useState('');
  const [savingAssignment, setSavingAssignment] = useState(false);
  const [staffConflict, setStaffConflict] = useState(null);
  const [emailingStaff, setEmailingStaff] = useState(false);

  const [editNote, setEditNote]           = useState('');
  const [savingNote, setSavingNote]       = useState(false);
  const [markingComplete, setMarkingComplete] = useState(false);

  const year  = viewDate.getFullYear();
  const month = viewDate.getMonth();

  // ── Derived ───────────────────────────────────────────────────────────────
  const bookingsByDate = useMemo(() => {
    const map = {};
    bookings
      .filter(b => b.status === 'confirmed' || b.status === 'completed')
      .forEach(b => {
        const d = b.event_date;
        if (!map[d]) map[d] = [];
        map[d].push(b);
      });
    return map;
  }, [bookings]);

  const conflictDates = useMemo(() => new Set(
    Object.entries(bookingsByDate)
      .filter(([, bs]) => bs.filter(b => b.status === 'confirmed').length >= 2)
      .map(([d]) => d)
  ), [bookingsByDate]);

  const blockedSet = useMemo(() => new Set(blockedDates.map(d => d.date)), [blockedDates]);

  // ── Calendar grid ─────────────────────────────────────────────────────────
  const firstDow    = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(firstDow).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);

  const dateStr = d => d
    ? `${year}-${String(month + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`
    : null;

  // ── Fetch blocked dates + realtime ────────────────────────────────────────
  useEffect(() => {
    if (!supabase) return;
    supabase.from('blocked_dates').select('*').order('date')
      .then(({ data }) => { if (data) setBlockedDates(data); });
    const ch = supabase.channel('cal-blocked')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'blocked_dates' }, () => {
        supabase.from('blocked_dates').select('*').order('date')
          .then(({ data }) => { if (data) setBlockedDates(data); });
      }).subscribe();
    return () => supabase.removeChannel(ch);
  }, []);

  // ── Fetch all staff once ──────────────────────────────────────────────────
  useEffect(() => {
    if (!supabase) return;
    supabase.from('staff_members').select('*').eq('is_active', true).order('name')
      .then(({ data }) => { if (data) setAllStaff(data); });
  }, []);

  // ── Load assignments when date is selected ────────────────────────────────
  useEffect(() => {
    if (!selectedDate || !supabase) return;
    setStaffConflict(null);
    if (!dateAssignments[selectedDate]) {
      supabase.from('event_staff_assignments')
        .select('*, staff_members(*)')
        .eq('event_date', selectedDate)
        .then(({ data }) => {
          if (data) setDateAssignments(prev => ({ ...prev, [selectedDate]: data }));
        });
    }
  }, [selectedDate]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Prefill Add Team Member time from the day's event time ────────────────
  useEffect(() => {
    if (!selectedDate) return;
    const booking = (bookingsByDate[selectedDate] || [])[0];
    if (booking?.event_time) {
      setAddStart(booking.event_time);
      setAddEnd(addMinutes(booking.event_time, booking.duration_minutes || 180));
    } else {
      setAddStart('');
      setAddEnd('');
    }
    setAddStaffNote('');
    setEditAssignId(null);
  }, [selectedDate]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Sync selectedBooking when bookings prop updates ───────────────────────
  useEffect(() => {
    if (!selectedBooking) return;
    const updated = bookings.find(b => b.id === selectedBooking.id);
    if (updated) setSelectedBooking(updated);
  }, [bookings]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Realtime: bookings ────────────────────────────────────────────────────
  useEffect(() => {
    if (!supabase || !setBookings) return;
    const ch = supabase.channel('cal-bookings-rt')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bookings' }, payload => {
        setBookings(prev => [...prev, payload.new]);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bookings' }, payload => {
        setBookings(prev => prev.map(b => b.id === payload.new.id ? { ...b, ...payload.new } : b));
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'bookings' }, payload => {
        setBookings(prev => prev.filter(b => b.id !== payload.old.id));
      })
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, [setBookings]);

  // ── Cell styling ──────────────────────────────────────────────────────────
  const cellClass = (ds) => {
    const base = 'relative rounded-xl p-1 min-h-[72px] transition border cursor-pointer ';
    const todayRing = ds === today ? 'ring-2 ring-amber-400 ' : '';
    const isPast = ds < today;
    if (blockedSet.has(ds) || conflictDates.has(ds))
      return base + todayRing + 'bg-red-100 border-red-300';
    const bs = bookingsByDate[ds] || [];
    const hasConfirmed = bs.some(b => b.status === 'confirmed');
    const hasCompleted = bs.some(b => b.status === 'completed');
    if (hasCompleted && !hasConfirmed)
      return base + todayRing + 'bg-gray-100 border-gray-300';
    if (hasConfirmed)
      return base + todayRing + 'bg-green-100 border-green-300';
    if (ds === today)
      return base + 'ring-2 ring-amber-400 bg-amber-50 border-amber-200';
    if (isPast)
      return base + 'bg-gray-50 border-gray-100 opacity-60';
    return base + 'border-gray-100 hover:border-gray-300 hover:bg-gray-50';
  };

  // ── Staff handlers ────────────────────────────────────────────────────────
  const handleAddStaff = async () => {
    if (!addStaffId || !selectedDate || !supabase) return;
    setAddingStaff(true);
    setStaffConflict(null);
    const { data: existing } = await supabase
      .from('event_staff_assignments').select('id, staff_members(name)')
      .eq('staff_member_id', addStaffId).eq('event_date', selectedDate);
    if (existing?.length) {
      setStaffConflict(`${existing[0].staff_members?.name || 'This person'} is already assigned on ${selectedDate}.`);
      setAddingStaff(false);
      return;
    }
    const bookingId = (bookingsByDate[selectedDate] || [])[0]?.id || null;
    const { data } = await supabase.from('event_staff_assignments')
      .insert({ event_date: selectedDate, staff_member_id: addStaffId, booking_id: bookingId, start_time: addStart || null, end_time: addEnd || null, staff_note: addStaffNote.trim() || null })
      .select('*, staff_members(*)').single();
    if (data) {
      setDateAssignments(prev => ({ ...prev, [selectedDate]: [...(prev[selectedDate] || []), data] }));
      setAddStaffId(''); setAddStart(''); setAddEnd(''); setAddStaffNote('');
    }
    setAddingStaff(false);
  };

  const handleForceAddStaff = async () => {
    if (!addStaffId || !selectedDate || !supabase) return;
    setStaffConflict(null); setAddingStaff(true);
    const bookingId = (bookingsByDate[selectedDate] || [])[0]?.id || null;
    const { data } = await supabase.from('event_staff_assignments')
      .insert({ event_date: selectedDate, staff_member_id: addStaffId, booking_id: bookingId, start_time: addStart || null, end_time: addEnd || null, staff_note: addStaffNote.trim() || null })
      .select('*, staff_members(*)').single();
    if (data) {
      setDateAssignments(prev => ({ ...prev, [selectedDate]: [...(prev[selectedDate] || []), data] }));
      setAddStaffId(''); setAddStart(''); setAddEnd(''); setAddStaffNote('');
    }
    setAddingStaff(false);
  };

  const handleRemoveStaff = async (assignmentId) => {
    if (!supabase) return;
    await supabase.from('event_staff_assignments').delete().eq('id', assignmentId);
    setDateAssignments(prev => ({
      ...prev,
      [selectedDate]: (prev[selectedDate] || []).filter(a => a.id !== assignmentId),
    }));
  };

  const toggleEditAssignment = (a) => {
    if (editAssignId === a.id) { setEditAssignId(null); return; }
    setEditAssignId(a.id);
    setEditAssignStart(a.start_time || '');
    setEditAssignEnd(a.end_time || '');
    setEditAssignNote(a.staff_note || '');
  };

  const saveAssignmentEdit = async (a) => {
    if (!supabase) return;
    setSavingAssignment(true);
    const update = {
      start_time: editAssignStart || null,
      end_time:   editAssignEnd || null,
      staff_note: editAssignNote.trim() || null,
    };
    const { data, error } = await supabase.from('event_staff_assignments')
      .update(update).eq('id', a.id).select('*, staff_members(*)').single();
    if (!error) {
      setDateAssignments(prev => ({
        ...prev,
        [selectedDate]: (prev[selectedDate] || []).map(x => x.id === a.id ? { ...x, ...data } : x),
      }));
      const timeChanged = update.start_time !== (a.start_time || null) || update.end_time !== (a.end_time || null);
      if (timeChanged && a.staff_member_id) {
        await supabase.from('staff_notifications').insert({
          staff_member_id: a.staff_member_id,
          type: 'shift_updated',
          title: 'Your shift was updated',
          body: `Your shift on ${selectedDate} is now ${update.start_time ? format12h(update.start_time) : 'TBD'} – ${update.end_time ? format12h(update.end_time) : 'TBD'}.`,
        });
      }
      setEditAssignId(null);
    }
    setSavingAssignment(false);
  };

  const handleEmailStaff = async () => {
    const assignments = (dateAssignments[selectedDate] || []).filter(a => a.staff_members?.email);
    if (!assignments.length) { alert('No team members with email addresses on this date.'); return; }
    setEmailingStaff(true);
    const { data: { session } } = await supabase.auth.getSession();
    for (const a of assignments) {
      const sm = a.staff_members;
      const timeStr = (a.start_time && a.end_time)
        ? `${format12h(a.start_time)} – ${format12h(a.end_time)}`
        : a.start_time ? `Starting ${format12h(a.start_time)}` : 'Time TBD';
      await fetch('/api/email', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token || ''}` },
        body: JSON.stringify({
          type: 'individual', to: sm.email,
          subject: `Your Shift on ${selectedDate} — Fiesta Catering Co.`,
          message: `Hi ${sm.name},\n\nYou have a shift scheduled:\n\nDate: ${selectedDate}\nTime: ${timeStr}\n\nPlease confirm your availability.\n\nFiesta Catering Co.`,
        }),
      });
    }
    setEmailingStaff(false);
    alert(`Sent to ${assignments.length} team member${assignments.length > 1 ? 's' : ''}.`);
  };

  const handleSaveNote = async () => {
    if (!selectedBooking) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    setSavingNote(true);
    const res = await fetch('/api/admin/bookings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ id: selectedBooking.id, manager_note: editNote }),
    });
    if (res.ok) {
      const updated = await res.json();
      setBookings(prev => prev.map(b => b.id === updated.id ? updated : b));
      setSelectedBooking(updated);
    }
    setSavingNote(false);
  };

  const handleMarkComplete = async () => {
    if (!selectedBooking) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    setMarkingComplete(true);
    const res = await fetch('/api/admin/bookings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ id: selectedBooking.id, status: 'completed', completed_at: new Date().toISOString() }),
    });
    if (res.ok) {
      const updated = await res.json();
      setBookings(prev => prev.map(b => b.id === updated.id ? updated : b));
      setSelectedBooking(updated);
    }
    setMarkingComplete(false);
  };

  const handleUpdateBookingStatus = async (bookingId, status) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const res = await fetch('/api/admin/bookings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ id: bookingId, status }),
    });
    if (res.ok) {
      const updated = await res.json();
      setBookings(prev => prev.map(b => b.id === updated.id ? updated : b));
      if (selectedBooking?.id === bookingId) setSelectedBooking(updated);
    }
  };

  // ── Open booking detail ───────────────────────────────────────────────────
  const openBooking = (b) => {
    setSelectedBooking(b);
    setEditNote(b.manager_note || '');
  };

  const closeBooking = () => {
    setSelectedBooking(null);
    setEditNote('');
  };

  // Modal-derived
  const selectedDayBookings  = selectedDate ? (bookingsByDate[selectedDate] || []) : [];
  const selectedAssignments  = selectedDate ? (dateAssignments[selectedDate] || []) : [];
  const isBlocked            = selectedDate ? blockedSet.has(selectedDate) : false;

  return (
    <div className="space-y-5">

      {/* Conflict warning */}
      {conflictDates.size > 0 && (
        <div className="bg-red-50 border border-red-300 rounded-xl px-5 py-3 flex items-start gap-3">
          <span className="text-red-500 mt-0.5 shrink-0"><IconWarning cls="w-5 h-5" /></span>
          <div>
            <p className="font-bold text-red-700 text-sm">{conflictDates.size} double-booking conflict{conflictDates.size > 1 ? 's' : ''}</p>
            <p className="text-red-600 text-xs mt-0.5">{[...conflictDates].join(' · ')} — two or more confirmed bookings share this date.</p>
          </div>
        </div>
      )}

      {/* Calendar card */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <button onClick={() => setViewDate(new Date(year, month - 1, 1))} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500 transition"><IconChevronLeft /></button>
          <h3 className="font-bold text-lg text-[#1f140f]">{MONTH_NAMES[month]} {year}</h3>
          <button onClick={() => setViewDate(new Date(year, month + 1, 1))} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500 transition">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-4 px-6 py-3 bg-gray-50 border-b border-gray-100 text-xs font-medium text-gray-500">
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-green-100 border border-green-300 inline-block"/><span>Confirmed / Completed</span></span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-red-100 border border-red-300 inline-block"/><span>Conflict / Blocked</span></span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-amber-50 border-2 border-amber-400 inline-block"/><span>Today</span></span>
        </div>

        {/* Day labels */}
        <div className="grid grid-cols-7 border-b border-gray-100">
          {DAY_LABELS.map(d => (
            <div key={d} className="py-2 text-center text-xs font-bold text-gray-400 uppercase tracking-wide">{d}</div>
          ))}
        </div>

        {/* Grid */}
        <div className="grid grid-cols-7 gap-1 p-3">
          {cells.map((day, i) => {
            const ds = dateStr(day);
            const bs = ds ? (bookingsByDate[ds] || []) : [];
            const isSelected = ds === selectedDate;
            const blocked = ds ? blockedSet.has(ds) : false;
            return (
              <div key={i} onClick={() => ds && setSelectedDate(ds === selectedDate ? null : ds)}
                className={`${day ? cellClass(ds) : ''} ${isSelected ? 'ring-2 ring-[#ea580c]' : ''}`}>
                {day && (
                  <>
                    <span className={`text-xs font-bold px-1 ${ds === today ? 'text-amber-700' : blocked ? 'text-red-500' : 'text-gray-700'}`}>{day}</span>
                    {blocked && <span className="block text-[10px] text-red-500 font-bold px-1 leading-tight">Blocked</span>}
                    {!blocked && (
                      <div className="mt-0.5 px-1 space-y-0.5">
                        {bs.slice(0, 2).map(b => (
                          <div key={b.id} className={`text-[10px] font-semibold px-1 rounded truncate ${BOOKING_STATUS_COLORS[b.status] || 'bg-gray-100 text-gray-600'}`}>
                            {b.invoices?.customers?.name?.split(' ')[0] || 'Booking'}
                          </div>
                        ))}
                        {bs.length > 2 && <div className="text-[10px] text-gray-400 px-1">+{bs.length - 2}</div>}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Day panel modal ──────────────────────────────────────────────────── */}
      {selectedDate && !selectedBooking && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelectedDate(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>

            <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl z-10">
              <div className="flex items-center gap-3">
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">Event Date</p>
                  <h3 className="text-xl font-bold text-[#1f140f]">{selectedDate}</h3>
                </div>
                {isBlocked && <span className="bg-red-100 text-red-700 text-xs font-bold px-2.5 py-1 rounded-full">Blocked</span>}
                {conflictDates.has(selectedDate) && (
                  <span className="flex items-center gap-1 bg-red-100 text-red-700 text-xs font-bold px-2.5 py-1 rounded-full">
                    <IconWarning cls="w-3 h-3" /> Conflict
                  </span>
                )}
              </div>
              <button onClick={() => setSelectedDate(null)} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition"><IconX /></button>
            </div>

            <div className="p-6 space-y-6">

              {/* Bookings for this day */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">Bookings ({selectedDayBookings.length})</p>
                </div>
                {selectedDayBookings.length === 0 ? (
                  <p className="text-sm text-gray-400">No bookings on this date.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedDayBookings.map(b => (
                      <div key={b.id}
                        onClick={() => openBooking(b)}
                        className="flex items-center justify-between p-3 rounded-xl border border-gray-100 hover:border-[#ea580c] hover:bg-orange-50 cursor-pointer transition"
                      >
                        <div>
                          <p className="font-semibold text-sm text-gray-800">
                            {b.invoices?.customers?.name || 'Unlinked Booking'}
                          </p>
                          <p className="text-xs text-gray-400">
                            {b.event_time ? format12h(b.event_time) + ' · ' : ''}
                            {b.invoices?.invoice_number ? `#${b.invoices.invoice_number}` : 'No invoice'}
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${BOOKING_STATUS_COLORS[b.status] || 'bg-gray-100 text-gray-600'}`}>
                          {b.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Team for this day */}
              <div className="border-t border-gray-100 pt-5">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">Team ({selectedAssignments.length})</p>
                  {selectedAssignments.length > 0 && (
                    <button onClick={handleEmailStaff} disabled={emailingStaff}
                      className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition disabled:opacity-50">
                      <IconMail cls="w-3 h-3" /> {emailingStaff ? 'Sending…' : 'Email Team'}
                    </button>
                  )}
                </div>
                {selectedAssignments.length > 0 && (
                  <div className="space-y-2 mb-4">
                    {selectedAssignments.map(a => (
                      <div key={a.id} className="rounded-xl bg-gray-50 border border-gray-100">
                        <div className="flex items-center justify-between p-3">
                          <button onClick={() => toggleEditAssignment(a)} className="text-left">
                            <p className="text-sm font-semibold text-gray-800 hover:underline">{a.staff_members?.name || 'Unknown'}</p>
                            {(a.start_time || a.end_time) && (
                              <p className="text-xs text-gray-500">{format12h(a.start_time)} – {format12h(a.end_time)}</p>
                            )}
                          </button>
                          <button onClick={() => handleRemoveStaff(a.id)} className="text-xs text-red-500 hover:text-red-700 hover:bg-red-50 px-2 py-1 rounded-lg transition font-semibold">Remove</button>
                        </div>
                        {editAssignId === a.id && (
                          <div className="px-3 pb-3 space-y-2 border-t border-gray-200 pt-3">
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-xs text-gray-500 block mb-1">Start Time</label>
                                <input type="time" value={editAssignStart} onChange={e => setEditAssignStart(e.target.value)}
                                  className="w-full p-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#ea580c]" />
                              </div>
                              <div>
                                <label className="text-xs text-gray-500 block mb-1">End Time</label>
                                <input type="time" value={editAssignEnd} onChange={e => setEditAssignEnd(e.target.value)}
                                  className="w-full p-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#ea580c]" />
                              </div>
                            </div>
                            <div>
                              <label className="text-xs text-gray-500 block mb-1">Note for them (private)</label>
                              <textarea rows={2} value={editAssignNote} onChange={e => setEditAssignNote(e.target.value)}
                                className="w-full p-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#ea580c] resize-none" />
                            </div>
                            <button onClick={() => saveAssignmentEdit(a)} disabled={savingAssignment}
                              className="w-full bg-[#ea580c] text-white py-2 rounded-lg text-sm font-bold hover:bg-[#c2410c] transition disabled:opacity-50">
                              {savingAssignment ? 'Saving…' : 'Save'}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {staffConflict && (
                  <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-3 flex items-start gap-2">
                    <IconWarning cls="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                    <p className="text-xs text-red-700 flex-1">{staffConflict}</p>
                    <div className="flex gap-2 shrink-0">
                      <button onClick={handleForceAddStaff} className="text-xs font-bold text-red-700 underline">Add Anyway</button>
                      <button onClick={() => setStaffConflict(null)} className="text-xs text-gray-500">Cancel</button>
                    </div>
                  </div>
                )}
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                  <p className="text-xs font-bold text-gray-500 mb-3">Add Team Member</p>
                  {allStaff.length === 0 ? (
                    <p className="text-xs text-gray-400">No team members yet. Add them in the Team tab.</p>
                  ) : (
                    <div className="space-y-2">
                      <select value={addStaffId} onChange={e => setAddStaffId(e.target.value)}
                        className="w-full p-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#ea580c]">
                        <option value="">— Select team member —</option>
                        {allStaff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-xs text-gray-500 block mb-1">Start Time</label>
                          <input type="time" value={addStart} onChange={e => setAddStart(e.target.value)} className="w-full p-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#ea580c]" />
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 block mb-1">End Time</label>
                          <input type="time" value={addEnd} onChange={e => setAddEnd(e.target.value)} className="w-full p-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#ea580c]" />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 block mb-1">Note for them (private)</label>
                        <textarea rows={2} value={addStaffNote} onChange={e => setAddStaffNote(e.target.value)}
                          placeholder="Only this team member will see this"
                          className="w-full p-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#ea580c] resize-none" />
                      </div>
                      <button onClick={handleAddStaff} disabled={!addStaffId || addingStaff}
                        className="w-full bg-[#ea580c] text-white py-2 rounded-lg text-sm font-bold hover:bg-[#c2410c] transition disabled:opacity-50">
                        {addingStaff ? 'Adding…' : '+ Add to Shift'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Days Off management */}
              <div className="border-t border-gray-100 pt-5">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">Days Off</p>
                {isBlocked && <p className="text-xs text-red-600 font-semibold mb-3">This date is currently blocked.</p>}
                <BlockedDatesManager onDatesChange={setBlockedDates} />
              </div>

            </div>
          </div>
        </div>
      )}

      {/* ── Booking detail modal ──────────────────────────────────────────────── */}
      {selectedBooking && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={closeBooking}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>

            {/* Header */}
            <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl z-10">
              <div className="flex items-center gap-3">
                <button onClick={closeBooking} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition">
                  <IconChevronLeft />
                </button>
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">Booking Detail</p>
                  <h3 className="text-xl font-bold text-[#1f140f]">
                    {selectedBooking.invoices?.customers?.name || 'Unlinked Booking'} — {selectedBooking.event_date}
                  </h3>
                </div>
              </div>
              <button onClick={closeBooking} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition"><IconX /></button>
            </div>

            <div className="p-6 space-y-6">

              {/* Booking info */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-1">Status</p>
                  <select
                    value={selectedBooking.status}
                    onChange={e => handleUpdateBookingStatus(selectedBooking.id, e.target.value)}
                    className="p-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#ea580c] bg-white"
                  >
                    <option value="confirmed">Confirmed</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
                {selectedBooking.event_time && (
                  <div>
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-1">Time</p>
                    <p className="text-sm font-semibold text-gray-800">{format12h(selectedBooking.event_time)}</p>
                  </div>
                )}
                {selectedBooking.address && (
                  <div className="sm:col-span-2">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-1">Address</p>
                    <a
                      href={`https://maps.google.com/?q=${encodeURIComponent(selectedBooking.address)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 text-sm text-[#ea580c] hover:underline font-semibold"
                    >
                      <IconMapPin cls="w-4 h-4 flex-shrink-0" />
                      {selectedBooking.address}
                    </a>
                  </div>
                )}
              </div>

              {/* Invoice preview */}
              {selectedBooking.invoices && (
                <div className="border-t border-gray-100 pt-5">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">
                    Invoice {selectedBooking.invoices.invoice_number}
                  </p>
                  <div className="bg-gray-50 rounded-xl border border-gray-200 overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-100">
                        <tr>
                          <th className="text-left px-4 py-2 text-xs font-bold text-gray-500">Item</th>
                          <th className="text-center px-4 py-2 text-xs font-bold text-gray-500">Qty</th>
                          <th className="text-right px-4 py-2 text-xs font-bold text-gray-500">Price</th>
                          <th className="text-right px-4 py-2 text-xs font-bold text-gray-500">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {(selectedBooking.invoices.line_items || []).map((item, i) => (
                          <tr key={i}>
                            <td className="px-4 py-2 text-gray-800">{item.description}</td>
                            <td className="px-4 py-2 text-center text-gray-600">{item.qty}</td>
                            <td className="px-4 py-2 text-right text-gray-600">${parseFloat(item.unit_price || 0).toFixed(2)}</td>
                            <td className="px-4 py-2 text-right font-semibold text-gray-800">${(parseFloat(item.qty || 0) * parseFloat(item.unit_price || 0)).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="px-4 py-3 border-t border-gray-200 space-y-1 text-sm">
                      {parseFloat(selectedBooking.invoices.discount_amount || 0) > 0 && (
                        <div className="flex justify-between text-gray-500">
                          <span>Discount</span><span>-${parseFloat(selectedBooking.invoices.discount_amount).toFixed(2)}</span>
                        </div>
                      )}
                      {parseFloat(selectedBooking.invoices.tax_amount || 0) > 0 && (
                        <div className="flex justify-between text-gray-500">
                          <span>Tax</span><span>${parseFloat(selectedBooking.invoices.tax_amount).toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-[#ea580c] text-base pt-1 border-t border-gray-200">
                        <span>Total</span><span>${parseFloat(selectedBooking.invoices.total || 0).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Internal manager note */}
              <div className="border-t border-gray-100 pt-5">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-1">INTERNAL MANAGER NOTE</p>
                <p className="text-xs text-gray-400 mb-3">Saved internally and shared with assigned crew — never sent to the customer.</p>
                <textarea
                  value={editNote}
                  onChange={e => setEditNote(e.target.value)}
                  rows={3}
                  placeholder="Setup instructions, parking, special notes for crew…"
                  className="w-full p-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-[#ea580c] resize-none"
                />
                <button
                  onClick={handleSaveNote}
                  disabled={savingNote}
                  className="mt-2 px-4 py-2 bg-[#ea580c] text-white rounded-lg text-sm font-bold hover:bg-[#c2410c] transition disabled:opacity-60"
                >
                  {savingNote ? 'Saving…' : 'Save Note'}
                </button>
              </div>

              {/* Mark complete */}
              {selectedBooking.status !== 'completed' && selectedBooking.event_date <= today && (
                <div className="border-t border-gray-100 pt-5">
                  <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-green-800">Mark booking as completed</p>
                      <p className="text-xs text-green-600 mt-0.5">Updates status to completed and stamps the timestamp.</p>
                    </div>
                    <button
                      onClick={handleMarkComplete}
                      disabled={markingComplete}
                      className="flex items-center gap-1.5 bg-green-600 text-white text-sm font-bold px-4 py-2 rounded-lg hover:bg-green-700 transition disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <IconCheck cls="w-4 h-4" /> {markingComplete ? 'Marking…' : 'Mark Complete'}
                    </button>
                  </div>
                </div>
              )}
              {selectedBooking.status === 'completed' && selectedBooking.completed_at && (
                <div className="border-t border-gray-100 pt-5">
                  <p className="text-xs text-green-700 font-semibold flex items-center gap-1.5">
                    <IconCheck cls="w-4 h-4" />
                    Completed {new Date(selectedBooking.completed_at).toLocaleString()}
                  </p>
                </div>
              )}

              {/* Assigned team for this booking */}
              <div className="border-t border-gray-100 pt-5">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">
                  Assigned Team ({(dateAssignments[selectedBooking.event_date] || []).length})
                </p>
                {(dateAssignments[selectedBooking.event_date] || []).length === 0 ? (
                  <p className="text-xs text-gray-400">No team assigned yet. Go back to the day view to assign staff.</p>
                ) : (
                  <div className="space-y-2">
                    {(dateAssignments[selectedBooking.event_date] || []).map(a => (
                      <div key={a.id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 border border-gray-100">
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-gray-800">{a.staff_members?.name || 'Unknown'}</p>
                          {(a.start_time || a.end_time) && (
                            <p className="text-xs text-gray-500">{format12h(a.start_time)} – {format12h(a.end_time)}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      )}
    </div>
  );
}
