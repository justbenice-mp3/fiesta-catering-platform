'use client';
import { useState, useMemo, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';

// ── Helpers ───────────────────────────────────────────────────────────────────
function format12h(t) {
  if (!t) return '—';
  const [hh, mm] = t.split(':').map(Number);
  return `${(hh % 12) || 12}:${String(mm).padStart(2, '0')} ${hh >= 12 ? 'PM' : 'AM'}`;
}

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

function todayStr() {
  return new Date().toISOString().split('T')[0];
}

function getWeekDates(anchor) {
  const d = new Date(anchor + 'T12:00:00');
  const sun = new Date(d);
  sun.setDate(d.getDate() - d.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(sun);
    dt.setDate(sun.getDate() + i);
    return dt.toISOString().split('T')[0];
  });
}

function generateTimeOptions(startAfterMins = -1) {
  const opts = [];
  for (let h = 7; h <= 23; h++) {
    for (let m = 0; m < 60; m += 30) {
      if (h === 23 && m > 30) break;
      const totalMins = h * 60 + m;
      if (totalMins <= startAfterMins) continue;
      const v = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const p = h >= 12 ? 'PM' : 'AM';
      opts.push({ value: v, label: `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${p}` });
    }
  }
  return opts;
}

// Greedy column-assignment for overlapping events
function assignOverlapPositions(dayBookings) {
  const withTime = dayBookings
    .filter(b => b.event_time)
    .sort((a, b) => a.event_time.localeCompare(b.event_time));
  const noTime = dayBookings.filter(b => !b.event_time);

  const items = withTime.map(b => ({
    booking: b,
    start: timeToMins(b.event_time),
    end:   timeToMins(b.event_time) + (b.duration_minutes || 180),
    col:   0,
  }));

  const colEnds = [];
  for (const item of items) {
    let placed = false;
    for (let c = 0; c < colEnds.length; c++) {
      if (colEnds[c] <= item.start) {
        item.col = c; colEnds[c] = item.end; placed = true; break;
      }
    }
    if (!placed) { item.col = colEnds.length; colEnds.push(item.end); }
  }

  const totalCols = Math.max(1, colEnds.length);
  return [
    ...items.map(i => ({ booking: i.booking, colFrac: i.col / totalCols, widthFrac: 1 / totalCols })),
    ...noTime.map(b => ({ booking: b, colFrac: 0, widthFrac: 1 })),
  ];
}

// ── Constants ─────────────────────────────────────────────────────────────────
const HOUR_START = 7;
const HOUR_END   = 22;
const TOTAL_HRS  = HOUR_END - HOUR_START;
const HOUR_PX    = 64;
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Only confirmed and completed events appear on the planner
const PLANNER_STATUSES = ['confirmed', 'completed'];

const BOOKING_COLORS = {
  confirmed:   { card: 'bg-green-100 border-green-400 text-green-900',  dot: 'bg-green-500' },
  completed:   { card: 'bg-gray-100 border-gray-300 text-gray-500',     dot: 'bg-gray-400' },
};

const STATUS_BADGE = {
  confirmed:   'bg-green-100 text-green-800',
  completed:   'bg-gray-100 text-gray-600',
  tentative:   'bg-blue-100 text-blue-700',
  cancelled:   'bg-gray-100 text-gray-400',
  rescheduled: 'bg-amber-100 text-amber-700',
};

// ── Icons ─────────────────────────────────────────────────────────────────────
function IconX({cls='w-5 h-5'}) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
}
function IconChevronLeft() {
  return <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>;
}
function IconChevronRight() {
  return <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>;
}
function IconMap() {
  return <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>;
}
function IconCheck() {
  return <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>;
}
function IconSort() {
  return <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>;
}
function IconEdit() {
  return <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>;
}
function IconWarning() {
  return <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01"/></svg>;
}
function IconMail() {
  return <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="2,7 12,13 22,7"/></svg>;
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function EventsTab({ bookings = [], setBookings, externalJumpTo }) {
  const [anchorDate, setAnchorDate]           = useState(todayStr);
  const [mobileAnchor, setMobileAnchor]       = useState(todayStr);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [noteEditing, setNoteEditing]         = useState('');
  const [noteSaving, setNoteSaving]           = useState(false);
  const [rescheduleOpen, setRescheduleOpen]   = useState(false);
  const [reschedNewDate, setReschedNewDate]   = useState('');
  const [reschedNewTime, setReschedNewTime]   = useState('');
  const [actionSaving, setActionSaving]       = useState(false);
  const [sortAsc, setSortAsc]                 = useState(true);
  const [highlightedId, setHighlightedId]     = useState(null);
  const highlightTimer                        = useRef(null);
  const cardRefs                              = useRef({});

  // History panel
  const [historyOpen, setHistoryOpen]       = useState(false);
  const [historyFilter, setHistoryFilter]   = useState('all');

  // Time editing state
  const [timeEditing, setTimeEditing]   = useState(false);
  const [editStartTime, setEditStartTime] = useState('');
  const [editEndTime, setEditEndTime]   = useState('');
  const [timeSaving, setTimeSaving]     = useState(false);

  // Team member state
  const [allStaff, setAllStaff]           = useState([]);
  const [dateAssignments, setDateAssignments] = useState({});
  const [addStaffId, setAddStaffId]       = useState('');
  const [addStaffStart, setAddStaffStart] = useState('');
  const [addStaffEnd, setAddStaffEnd]     = useState('');
  const [addStaffNote, setAddStaffNote]   = useState('');
  const [addingStaff, setAddingStaff]     = useState(false);
  const [staffConflict, setStaffConflict] = useState(null);
  const [emailingStaff, setEmailingStaff] = useState(false);
  const [editAssignId, setEditAssignId]       = useState(null);
  const [editAssignStart, setEditAssignStart] = useState('');
  const [editAssignEnd, setEditAssignEnd]     = useState('');
  const [editAssignNote, setEditAssignNote]   = useState('');
  const [savingAssignment, setSavingAssignment] = useState(false);

  const weekDates = useMemo(() => getWeekDates(anchorDate), [anchorDate]);

  const weekLabel = useMemo(() => {
    const fmt = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return `${fmt(weekDates[0])} – ${fmt(weekDates[6])}, ${new Date(weekDates[6] + 'T12:00:00').getFullYear()}`;
  }, [weekDates]);

  // Only active bookings on the planner
  const activeBookings = useMemo(() => bookings.filter(b => PLANNER_STATUSES.includes(b.status)), [bookings]);

  const bookingsByDate = useMemo(() => {
    const map = {};
    for (const b of activeBookings) {
      if (!map[b.event_date]) map[b.event_date] = [];
      map[b.event_date].push(b);
    }
    return map;
  }, [activeBookings]);

  // Agenda (phone): groups active bookings by day from mobileAnchor onward (or back to it,
  // via the "Earlier" control) — days with zero events are never created, so the list is
  // always dense and scannable without an empty-day placeholder to scroll past.
  const agendaGroups = useMemo(() => {
    const filtered = activeBookings.filter(b => b.event_date >= mobileAnchor);
    const map = {};
    for (const b of filtered) {
      if (!map[b.event_date]) map[b.event_date] = [];
      map[b.event_date].push(b);
    }
    return Object.keys(map).sort().map(date => ({
      date,
      events: [...map[date]].sort((a, b) => (a.event_time || '99:99').localeCompare(b.event_time || '99:99')),
    }));
  }, [activeBookings, mobileAnchor]);

  const sortKey = b => `${b.event_date}T${b.event_time || '99:99'}`;

  const sortedList = useMemo(() => {
    const dir = sortAsc ? 1 : -1;
    return [...activeBookings].filter(b => b.status === 'confirmed').sort((a, b) => dir * sortKey(a).localeCompare(sortKey(b)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBookings, sortAsc]);

  // Keep modal in sync
  useEffect(() => {
    if (!selectedBooking) return;
    const fresh = bookings.find(b => b.id === selectedBooking.id);
    if (fresh && fresh !== selectedBooking) setSelectedBooking(fresh);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookings]);

  useEffect(() => {
    if (selectedBooking) setNoteEditing(selectedBooking.manager_note || '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBooking?.id]);

  // Load staff once
  useEffect(() => {
    if (!supabase) return;
    supabase.from('staff_members').select('*').eq('is_active', true).order('name')
      .then(({ data }) => { if (data) setAllStaff(data); });
  }, []);

  // Load assignments when a booking is selected
  useEffect(() => {
    if (!selectedBooking || !supabase) return;
    const date = selectedBooking.event_date;
    if (!dateAssignments[date]) {
      supabase.from('event_staff_assignments')
        .select('*, staff_members(*)')
        .eq('event_date', date)
        .then(({ data }) => {
          if (data) setDateAssignments(prev => ({ ...prev, [date]: data }));
        });
    }
    setStaffConflict(null);
    // Auto-fill staff shift times from event start/end
    if (selectedBooking.event_time) {
      setAddStaffStart(selectedBooking.event_time);
      setAddStaffEnd(addMinutes(selectedBooking.event_time, selectedBooking.duration_minutes || 180));
    } else {
      setAddStaffStart('');
      setAddStaffEnd('');
    }
    setAddStaffNote('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBooking?.id]);

  // External jump: navigate to a booking when arriving from another tab. Updates both the
  // desktop week anchor AND the agenda's anchor — previously only set anchorDate, so an
  // external jump landing on a phone-width screen never actually moved the agenda/mobile
  // view to the right date.
  useEffect(() => {
    if (!externalJumpTo) return;
    setAnchorDate(externalJumpTo.event_date);
    setMobileAnchor(externalJumpTo.event_date);
    setHighlightedId(externalJumpTo.id);
    clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setHighlightedId(null), 2500);
    setTimeout(() => {
      const el = cardRefs.current[externalJumpTo.id];
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalJumpTo?.id]);

  // Jump grid to a booking's week + highlight its card
  const jumpTo = (b) => {
    setAnchorDate(b.event_date);
    setHighlightedId(b.id);
    clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setHighlightedId(null), 2500);
    setTimeout(() => {
      const el = cardRefs.current[b.id];
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const getToken = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token;
  };

  const patchBooking = async (id, updates) => {
    const token = await getToken();
    const res = await fetch('/api/admin/bookings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ id, ...updates }),
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.error || 'Update failed'); }
    return res.json();
  };

  const closeModal = () => {
    setSelectedBooking(null); setRescheduleOpen(false);
    setReschedNewDate(''); setReschedNewTime('');
    setTimeEditing(false); setEditStartTime(''); setEditEndTime('');
    setStaffConflict(null);
  };

  const openModal = (b) => {
    setSelectedBooking(b);
    setTimeEditing(false);
  };

  const saveNote = async () => {
    if (!selectedBooking) return;
    setNoteSaving(true);
    try {
      const updated = await patchBooking(selectedBooking.id, { manager_note: noteEditing });
      setBookings(prev => prev.map(b => b.id === updated.id ? { ...b, manager_note: updated.manager_note } : b));
      setSelectedBooking(prev => prev ? { ...prev, manager_note: updated.manager_note } : prev);
    } catch (e) { alert(e.message); }
    setNoteSaving(false);
  };

  const markComplete = async () => {
    if (!selectedBooking || !window.confirm('Mark this event as completed?')) return;
    setActionSaving(true);
    try {
      const updated = await patchBooking(selectedBooking.id, { status: 'completed', completed_at: new Date().toISOString() });
      setBookings(prev => prev.map(b => b.id === updated.id ? { ...b, ...updated } : b));
      setSelectedBooking(prev => prev ? { ...prev, status: 'completed', completed_at: updated.completed_at } : prev);
    } catch (e) { alert(e.message); }
    setActionSaving(false);
  };

  const cancelEvent = async () => {
    if (!selectedBooking || !window.confirm('Cancel this event? It will be removed from the planner.')) return;
    setActionSaving(true);
    try {
      const updated = await patchBooking(selectedBooking.id, { status: 'cancelled' });
      setBookings(prev => prev.map(b => b.id === updated.id ? { ...b, status: 'cancelled' } : b));
      closeModal();
    } catch (e) { alert(e.message); }
    setActionSaving(false);
  };

  const reschedule = async () => {
    if (!reschedNewDate) { alert('Please enter a new date.'); return; }
    if (reschedNewDate < new Date().toISOString().split('T')[0]) { alert('New date cannot be in the past.'); return; }
    if (!window.confirm('This creates a new confirmed booking and marks the current one as rescheduled.')) return;
    setActionSaving(true);
    try {
      const token = await getToken();
      const newRes = await fetch('/api/admin/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          invoice_id:       selectedBooking.invoice_id,
          event_date:       reschedNewDate,
          event_time:       reschedNewTime || selectedBooking.event_time || null,
          duration_minutes: selectedBooking.duration_minutes || 180,
          address:          selectedBooking.address || null,
          status:           'confirmed',
        }),
      });
      if (!newRes.ok) { const e = await newRes.json(); throw new Error(e.error || 'Failed to create booking'); }
      const newBooking = await newRes.json();
      const updated = await patchBooking(selectedBooking.id, { status: 'rescheduled', rescheduled_to: newBooking.id });
      setBookings(prev => [
        ...prev.map(b => b.id === updated.id ? { ...b, status: 'rescheduled', rescheduled_to: newBooking.id } : b),
        newBooking,
      ]);
      closeModal();
    } catch (e) { alert(e.message); }
    setActionSaving(false);
  };

  // Save updated event time
  const saveTime = async () => {
    if (!editStartTime) { alert('Please select a start time.'); return; }
    setTimeSaving(true);
    try {
      const duration_minutes = (editStartTime && editEndTime)
        ? Math.max(30, timeToMins(editEndTime) - timeToMins(editStartTime))
        : selectedBooking.duration_minutes || 180;
      const updated = await patchBooking(selectedBooking.id, { event_time: editStartTime, duration_minutes });
      setBookings(prev => prev.map(b => b.id === updated.id ? { ...b, event_time: editStartTime, duration_minutes } : b));
      setSelectedBooking(prev => prev ? { ...prev, event_time: editStartTime, duration_minutes } : prev);
      setTimeEditing(false);
    } catch (e) { alert(e.message); }
    setTimeSaving(false);
  };

  // Team staff handlers
  const doAddStaff = async (date) => {
    const { data, error } = await supabase.from('event_staff_assignments')
      .insert({ event_date: date, staff_member_id: addStaffId, booking_id: selectedBooking.id, start_time: addStaffStart || null, end_time: addStaffEnd || null, staff_note: addStaffNote.trim() || null })
      .select('*, staff_members(*)').single();
    if (error) {
      console.error('[EventsTab] addStaff error:', error);
      alert('Failed to add staff member: ' + (error.message || 'Unknown error'));
    } else {
      const sm = data?.staff_members || allStaff.find(s => s.id === addStaffId) || null;
      const enriched = {
        ...(data || {}),
        staff_members: sm,
        event_date: date,
        staff_member_id: addStaffId,
        booking_id: selectedBooking.id,
        start_time: addStaffStart || null,
        end_time: addStaffEnd || null,
        staff_note: addStaffNote.trim() || null,
      };
      setDateAssignments(prev => ({ ...prev, [date]: [...(prev[date] || []), enriched] }));
    }
    setAddStaffId('');
    setAddStaffStart(selectedBooking.event_time || '');
    setAddStaffEnd(selectedBooking.event_time ? addMinutes(selectedBooking.event_time, selectedBooking.duration_minutes || 180) : '');
    setAddStaffNote('');
    setAddingStaff(false);
  };

  const handleAddStaff = async () => {
    if (!addStaffId || !selectedBooking) return;
    setAddingStaff(true);
    setStaffConflict(null);
    const date = selectedBooking.event_date;
    const { data: existing } = await supabase
      .from('event_staff_assignments').select('id, staff_members(name)')
      .eq('staff_member_id', addStaffId).eq('event_date', date);
    if (existing?.length) {
      setStaffConflict(`${existing[0].staff_members?.name || 'This person'} is already assigned on ${date}.`);
      setAddingStaff(false); return;
    }
    await doAddStaff(date);
  };

  const handleForceAddStaff = async () => {
    if (!addStaffId || !selectedBooking) return;
    setStaffConflict(null); setAddingStaff(true);
    await doAddStaff(selectedBooking.event_date);
  };

  const handleRemoveStaff = async (assignmentId) => {
    if (!selectedBooking) return;
    await supabase.from('event_staff_assignments').delete().eq('id', assignmentId);
    const date = selectedBooking.event_date;
    setDateAssignments(prev => ({ ...prev, [date]: (prev[date] || []).filter(a => a.id !== assignmentId) }));
  };

  const toggleEditAssignment = (a) => {
    if (editAssignId === a.id) { setEditAssignId(null); return; }
    setEditAssignId(a.id);
    setEditAssignStart(a.start_time || '');
    setEditAssignEnd(a.end_time || '');
    setEditAssignNote(a.staff_note || '');
  };

  const saveAssignmentEdit = async (a) => {
    setSavingAssignment(true);
    const update = {
      start_time: editAssignStart || null,
      end_time:   editAssignEnd || null,
      staff_note: editAssignNote.trim() || null,
    };
    const { data, error } = await supabase.from('event_staff_assignments')
      .update(update).eq('id', a.id).select('*, staff_members(*)').single();
    if (!error) {
      const date = selectedBooking.event_date;
      setDateAssignments(prev => ({
        ...prev,
        [date]: (prev[date] || []).map(x => x.id === a.id ? { ...x, ...data } : x),
      }));
      const timeChanged = update.start_time !== (a.start_time || null) || update.end_time !== (a.end_time || null);
      if (timeChanged && a.staff_member_id) {
        await supabase.from('staff_notifications').insert({
          staff_member_id: a.staff_member_id,
          type: 'shift_updated',
          title: 'Your shift was updated',
          body: `Your shift on ${selectedBooking.event_date} is now ${update.start_time ? format12h(update.start_time) : 'TBD'} – ${update.end_time ? format12h(update.end_time) : 'TBD'}.`,
        });
      }
      setEditAssignId(null);
    }
    setSavingAssignment(false);
  };

  const handleEmailStaff = async () => {
    if (!selectedBooking) return;
    const date = selectedBooking.event_date;
    const assignments = (dateAssignments[date] || []).filter(a => a.staff_members?.email);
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
          subject: `Your Shift on ${date} — Fiesta Catering Co.`,
          message: `Hi ${sm.name},\n\nYou have a shift scheduled:\n\nDate: ${date}\nTime: ${timeStr}\nEvent: ${selectedBooking.invoices?.customers?.name || 'Event'}\n\nPlease confirm your availability.\n\nFiesta Catering Co.`,
        }),
      });
    }
    setEmailingStaff(false);
    alert(`Sent to ${assignments.length} team member${assignments.length > 1 ? 's' : ''}.`);
  };

  const today = todayStr();
  const hourLabels = Array.from({ length: TOTAL_HRS }, (_, i) => {
    const h = HOUR_START + i;
    return `${(h % 12) || 12} ${h >= 12 ? 'PM' : 'AM'}`;
  });

  const startOpts = generateTimeOptions();
  const endOpts   = generateTimeOptions(timeToMins(editStartTime));

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      {/* ── PHONE: vertical agenda view (width-based, not orientation — see AgendaView
           below; the lg: breakpoint is deliberately above any phone's landscape width so
           rotating a phone never crosses into the desktop grid) ────────────────────── */}
      <div className="lg:hidden flex flex-col gap-4">
        {/* Agenda: vertical, day-grouped, scrollable. No grid, no time columns — just a
            scannable list. Same selectedBooking/openModal the desktop grid uses. */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-2.5 border-b border-gray-100 flex-wrap">
            <button
              onClick={() => { const d = new Date(mobileAnchor + 'T12:00:00'); d.setDate(d.getDate() - 14); setMobileAnchor(d.toISOString().split('T')[0]); }}
              className="px-3 py-1.5 text-xs font-semibold border border-gray-200 rounded-lg hover:border-[#ea580c] hover:text-[#ea580c] transition"
            >
              Earlier
            </button>
            <button
              onClick={() => setMobileAnchor(todayStr())}
              className="px-3 py-1.5 text-xs font-semibold border border-gray-200 rounded-lg hover:border-[#ea580c] hover:text-[#ea580c] transition"
            >
              Today
            </button>
            <button
              onClick={() => setHistoryOpen(true)}
              className="ml-auto text-xs font-semibold text-gray-500 hover:text-gray-800 border border-gray-200 hover:border-gray-400 px-3 py-1.5 rounded-lg transition"
            >
              History
            </button>
          </div>

          <div className="max-h-[70vh] overflow-y-auto">
            {agendaGroups.length === 0 && (
              <p className="text-sm text-gray-400 italic text-center py-12">No upcoming events.</p>
            )}
            {agendaGroups.map(group => (
              <div key={group.date}>
                <div className={`sticky top-0 z-10 px-4 py-2 text-xs font-bold uppercase tracking-widest border-b border-gray-100 ${group.date === today ? 'bg-orange-50 text-[#ea580c]' : 'bg-gray-50 text-gray-500'}`}>
                  {group.date === today ? 'Today · ' : ''}
                  {new Date(group.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                </div>
                {group.events.map(b => {
                  const colors = BOOKING_COLORS[b.status] || BOOKING_COLORS.confirmed;
                  const isHL   = b.id === highlightedId;
                  return (
                    <button
                      key={b.id}
                      ref={el => { if (el) cardRefs.current[b.id] = el; }}
                      onClick={() => openModal(b)}
                      className={`w-full text-left px-4 py-3.5 border-b border-gray-50 active:bg-orange-50 transition flex items-start gap-3 ${isHL ? 'ring-2 ring-inset ring-[#ea580c]' : ''}`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${colors.dot}`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-gray-800 truncate">
                          {b.invoices?.customers?.name || 'Unlinked'}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {b.event_time ? format12h(b.event_time) : 'No time set'}
                          {b.address ? ` · ${b.address}` : ''}
                        </p>
                      </div>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 capitalize ${STATUS_BADGE[b.status] || 'bg-gray-100 text-gray-500'}`}>
                        {b.status}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── DESKTOP/LAPTOP: list + weekly planner side by side (unchanged) ─── */}
      <div className="hidden lg:flex gap-4 items-start">

      {/* ── LEFT LIST COLUMN ──────────────────────────────────────────────── */}
      <div className="w-72 shrink-0 bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col overflow-hidden" style={{ maxHeight: TOTAL_HRS * HOUR_PX + 84 }}>
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between shrink-0">
          <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">
            Events ({sortedList.length})
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSortAsc(s => !s)}
              className="flex items-center gap-1 text-xs font-semibold text-[#ea580c] hover:underline transition"
            >
              <IconSort />
              {sortAsc ? 'Earliest first' : 'Furthest first'}
            </button>
            <button
              onClick={() => setHistoryOpen(true)}
              className="text-xs font-semibold text-gray-500 hover:text-gray-800 border border-gray-200 hover:border-gray-400 px-2 py-1 rounded transition"
            >
              History
            </button>
          </div>
        </div>

        <div className="overflow-y-auto flex-1">
          {sortedList.length === 0 && (
            <p className="text-xs text-gray-400 italic text-center py-8">No active events.</p>
          )}
          {sortedList.map(b => {
            const colors = BOOKING_COLORS[b.status] || BOOKING_COLORS.confirmed;
            const isInWeek = weekDates.includes(b.event_date);
            return (
              <button
                key={b.id}
                onClick={() => jumpTo(b)}
                className={`w-full text-left px-4 py-3 border-b border-gray-50 hover:bg-orange-50 transition flex items-start gap-2 ${isInWeek ? 'bg-orange-50/60' : ''}`}
              >
                <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${colors.dot}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-gray-800 truncate">
                    {b.invoices?.customers?.name || 'Unlinked'}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {b.event_date}
                    {b.event_time ? ` · ${format12h(b.event_time)}` : ''}
                  </p>
                </div>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 capitalize ${STATUS_BADGE[b.status] || 'bg-gray-100 text-gray-500'}`}>
                  {b.status}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── RIGHT PLANNER ────────────────────────────────────────────────── */}
      <div className="flex-1 min-w-0 flex flex-col gap-4">
        {/* Nav bar */}
        <div className="flex items-center gap-3 flex-wrap">
          <button onClick={() => { const d = new Date(weekDates[0]); d.setDate(d.getDate() - 7); setAnchorDate(d.toISOString().split('T')[0]); }}
            className="p-2 rounded-lg border border-gray-200 hover:border-[#ea580c] hover:text-[#ea580c] transition">
            <IconChevronLeft />
          </button>
          <button onClick={() => { const d = new Date(weekDates[6]); d.setDate(d.getDate() + 7); setAnchorDate(d.toISOString().split('T')[0]); }}
            className="p-2 rounded-lg border border-gray-200 hover:border-[#ea580c] hover:text-[#ea580c] transition">
            <IconChevronRight />
          </button>
          <button onClick={() => setAnchorDate(todayStr())}
            className="px-4 py-2 text-sm font-semibold border border-gray-200 rounded-lg hover:border-[#ea580c] hover:text-[#ea580c] transition">
            This Week
          </button>
          <span className="text-base font-bold text-[#1f140f] ml-1">{weekLabel}</span>
          <span className="text-xs text-gray-400 ml-auto">
            {activeBookings.filter(b => weekDates.includes(b.event_date)).length} active this week
          </span>
        </div>

        {/* Weekly grid */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
          <div className="flex" style={{ minWidth: 560 }}>
            {/* Time gutter */}
            <div className="w-14 shrink-0 border-r border-gray-100">
              <div className="h-10 border-b border-gray-100" />
              {hourLabels.map((label, i) => (
                <div key={i} className="flex items-start justify-end pr-2 text-[10px] text-gray-400 font-medium" style={{ height: HOUR_PX }}>
                  <span className="-mt-1.5">{label}</span>
                </div>
              ))}
            </div>

            {/* Day columns */}
            {weekDates.map((date, di) => {
              const dayBookings = bookingsByDate[date] || [];
              const positioned  = assignOverlapPositions(dayBookings);
              const isToday     = date === today;
              const dayNum      = new Date(date + 'T12:00:00').getDate();

              return (
                <div key={date} className="flex-1 border-r border-gray-100 last:border-r-0" style={{ minWidth: 64 }}>
                  <div className={`h-10 flex flex-col items-center justify-center border-b border-gray-100 ${isToday ? 'bg-orange-50' : ''}`}>
                    <span className="text-[10px] text-gray-400 font-medium uppercase">{DAY_LABELS[di]}</span>
                    <span className={`text-sm font-bold leading-none ${isToday ? 'text-[#ea580c]' : 'text-gray-700'}`}>{dayNum}</span>
                  </div>

                  <div className="relative" style={{ height: TOTAL_HRS * HOUR_PX }}>
                    {Array.from({ length: TOTAL_HRS }).map((_, i) => (
                      <div key={i} className="absolute w-full border-b border-gray-100" style={{ top: i * HOUR_PX }} />
                    ))}

                    {positioned.map(({ booking: b, colFrac, widthFrac }) => {
                      const colors = BOOKING_COLORS[b.status] || BOOKING_COLORS.confirmed;
                      const noTime = !b.event_time;
                      const topPx  = noTime ? 0 : (timeToMins(b.event_time) - HOUR_START * 60) / 60 * HOUR_PX;
                      const height = noTime ? 28 : Math.max(28, (b.duration_minutes || 180) / 60 * HOUR_PX);
                      const isHL   = b.id === highlightedId;

                      return (
                        <div
                          key={b.id}
                          ref={el => { if (el) cardRefs.current[b.id] = el; }}
                          onClick={() => openModal(b)}
                          className={`absolute rounded-md border px-1 py-0.5 cursor-pointer hover:opacity-80 transition overflow-hidden ${colors.card} ${isHL ? 'ring-2 ring-[#ea580c] ring-offset-1' : ''}`}
                          style={{
                            top:    Math.max(0, topPx),
                            height,
                            left:   `calc(${colFrac * 100}% + 1px)`,
                            width:  `calc(${widthFrac * 100}% - 2px)`,
                            zIndex: isHL ? 10 : 1,
                          }}
                          title={b.invoices?.customers?.name || 'Event'}
                        >
                          <div className="flex items-center gap-0.5">
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${colors.dot}`} />
                            <span className="text-[10px] font-bold truncate leading-tight">
                              {b.invoices?.customers?.name || 'Event'}
                            </span>
                          </div>
                          {!noTime && height >= 40 && (
                            <p className="text-[9px] opacity-70 truncate pl-2">{format12h(b.event_time)}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {/* end: hidden lg:flex desktop wrapper — modals below are siblings so they render at all breakpoints */}
      </div>

      {/* ── BOOKING DETAIL MODAL ─────────────────────────────────────────── */}
      {selectedBooking && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={closeModal}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            {/* Header */}
            <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-start justify-between rounded-t-2xl z-10">
              <div>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">Event</p>
                <h3 className="text-lg font-bold text-[#1f140f]">{selectedBooking.invoices?.customers?.name || 'Event'}</h3>
                <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-bold capitalize ${STATUS_BADGE[selectedBooking.status] || 'bg-gray-100 text-gray-600'}`}>
                  {selectedBooking.status}
                </span>
              </div>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition mt-1">
                <IconX />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Event info */}
              <section className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase">Date</p>
                    <p className="font-semibold text-gray-800">{selectedBooking.event_date}</p>
                    <p className="text-xs text-gray-400 mt-0.5">To change the date, use Reschedule below.</p>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Time</p>
                      {!timeEditing && !['cancelled','rescheduled','completed'].includes(selectedBooking.status) && (
                        <button onClick={() => {
                          setEditStartTime(selectedBooking.event_time || '');
                          setEditEndTime(selectedBooking.event_time ? addMinutes(selectedBooking.event_time, selectedBooking.duration_minutes || 180) : '');
                          setTimeEditing(true);
                        }} className="text-[#ea580c] hover:text-[#c2410c] transition">
                          <IconEdit />
                        </button>
                      )}
                    </div>
                    {timeEditing ? (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] text-gray-500 block mb-0.5">Start</label>
                            <select value={editStartTime} onChange={e => { setEditStartTime(e.target.value); setEditEndTime(''); }}
                              className="w-full p-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:border-[#ea580c] bg-white">
                              <option value="">— none —</option>
                              {startOpts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className="text-[10px] text-gray-500 block mb-0.5">End</label>
                            <select value={editEndTime} onChange={e => setEditEndTime(e.target.value)}
                              className="w-full p-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:border-[#ea580c] bg-white">
                              <option value="">— none —</option>
                              {endOpts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={saveTime} disabled={timeSaving || !editStartTime}
                            className="flex-1 bg-[#ea580c] text-white py-1.5 rounded text-xs font-bold hover:bg-[#c2410c] transition disabled:opacity-50">
                            {timeSaving ? 'Saving…' : 'Save Time'}
                          </button>
                          <button onClick={() => setTimeEditing(false)}
                            className="flex-1 border border-gray-200 text-gray-600 py-1.5 rounded text-xs font-semibold hover:bg-gray-50 transition">
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="font-semibold text-gray-800">
                        {selectedBooking.event_time ? (
                          <>
                            {format12h(selectedBooking.event_time)}
                            {selectedBooking.duration_minutes
                              ? ` – ${format12h(addMinutes(selectedBooking.event_time, selectedBooking.duration_minutes))}`
                              : ''}
                          </>
                        ) : '—'}
                      </p>
                    )}
                  </div>
                  {selectedBooking.invoices?.invoice_number && (
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Invoice</p>
                      <p className="font-semibold text-gray-800">{selectedBooking.invoices.invoice_number}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase">Duration</p>
                    <p className="font-semibold text-gray-800">
                      {selectedBooking.duration_minutes
                        ? `${(selectedBooking.duration_minutes / 60).toFixed(1).replace('.0','').replace('.5',' ½')} hrs`
                        : '3 hrs'}
                    </p>
                  </div>
                </div>

                {selectedBooking.address && (
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Address</p>
                    <a href={`https://maps.google.com/?q=${encodeURIComponent(selectedBooking.address)}`}
                      target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-blue-600 hover:underline font-medium text-sm">
                      <IconMap />
                      {selectedBooking.address}
                    </a>
                  </div>
                )}

                {selectedBooking.invoices?.customers && (
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Customer</p>
                    <p className="text-sm font-semibold text-gray-800">{selectedBooking.invoices.customers.name}</p>
                    {selectedBooking.invoices.customers.email && <p className="text-xs text-gray-500">{selectedBooking.invoices.customers.email}</p>}
                    {selectedBooking.invoices.customers.phone && <p className="text-xs text-gray-500">{selectedBooking.invoices.customers.phone}</p>}
                  </div>
                )}
              </section>

              {/* Invoice line items */}
              {selectedBooking.invoices?.line_items?.length > 0 && (
                <section>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Invoice Summary</p>
                  <div className="bg-gray-50 rounded-lg p-3 space-y-1">
                    {selectedBooking.invoices.line_items.map((item, i) => (
                      <div key={i} className="flex justify-between text-xs text-gray-700">
                        <span>{item.description}{item.qty > 1 ? ` ×${item.qty}` : ''}</span>
                        <span>${((item.qty || 0) * (item.unit_price || 0)).toFixed(2)}</span>
                      </div>
                    ))}
                    <div className="border-t border-gray-200 pt-1 mt-1 flex justify-between text-xs font-bold text-[#ea580c]">
                      <span>Total</span>
                      <span>${parseFloat(selectedBooking.invoices.total || 0).toFixed(2)}</span>
                    </div>
                  </div>
                </section>
              )}

              {/* Manager note */}
              <section>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">INTERNAL MANAGER NOTE</p>
                <p className="text-xs text-gray-400 mb-2">Internal only — shared with assigned crew, never sent to the customer.</p>
                <textarea rows={3} value={noteEditing} onChange={e => setNoteEditing(e.target.value)}
                  placeholder="Internal notes for the crew…"
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c] resize-none bg-amber-50"
                />
                <button onClick={saveNote} disabled={noteSaving || noteEditing === (selectedBooking.manager_note || '')}
                  className="mt-1 text-xs text-[#ea580c] font-semibold hover:underline disabled:opacity-40 transition">
                  {noteSaving ? 'Saving…' : 'Save Note'}
                </button>
              </section>

              {/* ── Team members ─────────────────────────────────────────── */}
              <section className="border-t border-gray-100 pt-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                    Team ({(dateAssignments[selectedBooking.event_date] || []).length})
                  </p>
                  {(dateAssignments[selectedBooking.event_date] || []).length > 0 && (
                    <button onClick={handleEmailStaff} disabled={emailingStaff}
                      className="flex items-center gap-1 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 rounded-lg transition disabled:opacity-50">
                      <IconMail /> {emailingStaff ? 'Sending…' : 'Email Team'}
                    </button>
                  )}
                </div>

                {(dateAssignments[selectedBooking.event_date] || []).length > 0 && (
                  <div className="space-y-2 mb-3">
                    {(dateAssignments[selectedBooking.event_date] || []).map(a => (
                      <div key={a.id} className="rounded-lg bg-gray-50 border border-gray-100">
                        <div className="flex items-center justify-between p-2.5">
                          <button onClick={() => toggleEditAssignment(a)} className="text-left">
                            <p className="text-sm font-semibold text-gray-800 hover:underline">{a.staff_members?.name || 'Unknown'}</p>
                            {(a.start_time || a.end_time) && (
                              <p className="text-xs text-gray-500">{format12h(a.start_time)} – {format12h(a.end_time)}</p>
                            )}
                          </button>
                          <button onClick={() => handleRemoveStaff(a.id)}
                            className="text-xs text-red-500 hover:text-red-700 hover:bg-red-50 px-2 py-1 rounded transition font-semibold">
                            Remove
                          </button>
                        </div>
                        {editAssignId === a.id && (
                          <div className="px-2.5 pb-2.5 space-y-2 border-t border-gray-200 pt-2.5">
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
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-3 flex items-start gap-2">
                    <IconWarning />
                    <p className="text-xs text-red-700 flex-1">{staffConflict}</p>
                    <div className="flex gap-2 shrink-0">
                      <button onClick={handleForceAddStaff} className="text-xs font-bold text-red-700 underline">Add Anyway</button>
                      <button onClick={() => setStaffConflict(null)} className="text-xs text-gray-500">Cancel</button>
                    </div>
                  </div>
                )}

                {allStaff.length === 0 ? (
                  <p className="text-xs text-gray-400">No team members yet. Add them in the Team tab.</p>
                ) : (
                  <div className="bg-gray-50 rounded-lg p-3 border border-gray-100 space-y-2">
                    <p className="text-xs font-bold text-gray-500">Add Team Member</p>
                    <select value={addStaffId} onChange={e => setAddStaffId(e.target.value)}
                      className="w-full p-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#ea580c]">
                      <option value="">— Select team member —</option>
                      {allStaff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-xs text-gray-500 block mb-1">Start Time</label>
                        <input type="time" value={addStaffStart} onChange={e => setAddStaffStart(e.target.value)}
                          className="w-full p-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#ea580c]" />
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 block mb-1">End Time</label>
                        <input type="time" value={addStaffEnd} onChange={e => setAddStaffEnd(e.target.value)}
                          className="w-full p-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#ea580c]" />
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
              </section>

              {/* Reschedule form */}
              {rescheduleOpen && (
                <section className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <p className="text-xs font-bold text-blue-800 mb-3">Reschedule to:</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-gray-500 block mb-1">New Date *</label>
                      <input type="date" value={reschedNewDate} min={new Date().toISOString().split('T')[0]} onChange={e => setReschedNewDate(e.target.value)}
                        className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]" />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-500 block mb-1">New Start Time</label>
                      <select value={reschedNewTime} onChange={e => setReschedNewTime(e.target.value)}
                        className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#ea580c] bg-white">
                        <option value="">Same as before</option>
                        {startOpts.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <button onClick={reschedule} disabled={actionSaving || !reschedNewDate}
                      className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition">
                      {actionSaving ? 'Saving…' : 'Confirm Reschedule'}
                    </button>
                    <button onClick={() => { setRescheduleOpen(false); setReschedNewDate(''); setReschedNewTime(''); }}
                      className="flex-1 border border-gray-200 text-gray-600 py-2 rounded-lg text-sm font-semibold hover:bg-gray-50 transition">
                      Cancel
                    </button>
                  </div>
                </section>
              )}

              {/* Lifecycle buttons */}
              {!rescheduleOpen && !['cancelled', 'rescheduled'].includes(selectedBooking.status) && (
                <section className="flex flex-wrap gap-2 pt-1">
                  {selectedBooking.status !== 'completed' && (
                    <button onClick={markComplete} disabled={actionSaving}
                      className="flex items-center gap-1.5 bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-green-700 disabled:opacity-50 transition">
                      <IconCheck /> Mark Completed
                    </button>
                  )}
                  <button onClick={() => setRescheduleOpen(true)} disabled={actionSaving}
                    className="flex items-center gap-1.5 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition">
                    Reschedule
                  </button>
                  <button onClick={cancelEvent} disabled={actionSaving}
                    className="flex items-center gap-1.5 border border-red-300 text-red-600 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-red-50 disabled:opacity-50 transition">
                    Cancel Event
                  </button>
                  <button onClick={saveNote} disabled={noteSaving || actionSaving}
                    className="flex items-center gap-1.5 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-gray-50 disabled:opacity-50 transition">
                    {noteSaving ? 'Saving…' : 'Save Note'}
                  </button>
                </section>
              )}

              {['cancelled', 'rescheduled'].includes(selectedBooking.status) && (
                <p className="text-xs text-gray-400 italic pt-1">
                  {selectedBooking.status === 'cancelled'
                    ? 'This event was cancelled.'
                    : 'This event was rescheduled to a new booking.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── HISTORY MODAL ─────────────────────────────────────────────────── */}
      {historyOpen && (() => {
        const HISTORY_STATUSES = ['completed', 'cancelled', 'rescheduled'];
        const historyBookings = bookings
          .filter(b => HISTORY_STATUSES.includes(b.status))
          .filter(b => historyFilter === 'all' || b.status === historyFilter)
          .sort((a, b) => b.event_date.localeCompare(a.event_date));
        return (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
            onClick={() => setHistoryOpen(false)}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col"
              onClick={e => e.stopPropagation()}>
              <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl z-10">
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Events</p>
                  <h3 className="text-lg font-bold text-[#1f140f]">History</h3>
                </div>
                <button onClick={() => setHistoryOpen(false)} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition">
                  <IconX />
                </button>
              </div>
              <div className="px-6 pt-4 pb-2 flex gap-2 shrink-0">
                {['all', 'completed', 'cancelled', 'rescheduled'].map(f => (
                  <button key={f} onClick={() => setHistoryFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition ${historyFilter === f ? 'bg-[#ea580c] text-white' : 'border border-gray-200 text-gray-600 hover:border-gray-400'}`}>
                    {f}
                  </button>
                ))}
              </div>
              <div className="overflow-y-auto flex-1 px-6 pb-6">
                {historyBookings.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-10">No {historyFilter === 'all' ? '' : historyFilter + ' '}events found.</p>
                ) : (
                  <div className="space-y-2 mt-3">
                    {historyBookings.map(b => (
                      <button key={b.id} onClick={() => { setHistoryOpen(false); openModal(b); }}
                        className="w-full text-left bg-gray-50 hover:bg-orange-50 border border-gray-200 hover:border-[#ea580c] rounded-xl px-4 py-3 transition flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-sm text-gray-800">{b.invoices?.customers?.name || 'Unnamed'}</p>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {b.event_date}{b.event_time ? ` · ${format12h(b.event_time)}` : ''}
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold capitalize shrink-0 ${STATUS_BADGE[b.status] || 'bg-gray-100 text-gray-500'}`}>
                          {b.status}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
