'use client';
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';

function IconPlus({ cls = 'w-4 h-4' }) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>;
}
function IconX({ cls = 'w-3.5 h-3.5' }) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
}
function IconCalX({ cls = 'w-4 h-4' }) {
  return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="10" y1="14" x2="14" y2="18"/><line x1="14" y1="14" x2="10" y2="18"/></svg>;
}

function datesInRange(start, end) {
  const out = [];
  const d = new Date(start + 'T00:00:00');
  const last = new Date((end || start) + 'T00:00:00');
  while (d <= last) {
    out.push(d.toISOString().slice(0, 10));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

export default function BlockedDatesManager({ onDatesChange }) {
  const [dates, setDates]   = useState([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate]     = useState('');
  const [adding, setAdding] = useState(false);

  const pushUpdate = (next) => {
    setDates(next);
    onDatesChange?.(next);
  };

  const load = async () => {
    const { data } = await supabase.from('blocked_dates').select('*').order('date');
    if (data) pushUpdate(data);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel('blocked-dates-mgr')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'blocked_dates' }, () => load())
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const addDate = async () => {
    if (!startDate) return;
    if (endDate && endDate < startDate) return;
    setAdding(true);
    const existing = new Set(dates.map(d => d.date));
    const rows = datesInRange(startDate, endDate).filter(date => !existing.has(date)).map(date => ({ date }));
    if (rows.length === 0) { setAdding(false); setStartDate(''); setEndDate(''); return; }
    const { data, error } = await supabase.from('blocked_dates').insert(rows).select();
    if (!error && data) {
      const next = [...dates, ...data].sort((a, b) => a.date.localeCompare(b.date));
      pushUpdate(next);
      setStartDate('');
      setEndDate('');
    }
    setAdding(false);
  };

  const removeDate = async (id) => {
    await supabase.from('blocked_dates').delete().eq('id', id);
    pushUpdate(dates.filter(d => d.id !== id));
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2 items-end flex-wrap">
        <div className="flex-1 min-w-[140px]">
          <label className="text-xs font-semibold text-gray-500 block mb-1">Start date</label>
          <input
            type="date"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            className="w-full p-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]"
          />
        </div>
        <div className="flex-1 min-w-[140px]">
          <label className="text-xs font-semibold text-gray-500 block mb-1">End date (optional)</label>
          <input
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={e => setEndDate(e.target.value)}
            className="w-full p-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#ea580c]"
          />
        </div>
        <button
          onClick={addDate}
          disabled={!startDate || adding}
          className="flex items-center gap-1.5 bg-[#ea580c] text-white px-4 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#c2410c] transition disabled:opacity-50 whitespace-nowrap"
        >
          <IconPlus /> Block {endDate && endDate !== startDate ? 'Range' : 'Date'}
        </button>
      </div>

      {dates.length === 0 ? (
        <p className="text-sm text-gray-400 text-center py-3">No dates blocked.</p>
      ) : (
        <ul className="space-y-1.5 max-h-56 overflow-y-auto">
          {dates.map(d => (
            <li key={d.id} className="flex items-center justify-between bg-red-50 border border-red-100 rounded-lg px-3 py-2">
              <div className="flex items-center gap-2">
                <IconCalX cls="w-4 h-4 text-red-400 shrink-0" />
                <span className="text-sm font-semibold text-red-800">{d.date}</span>
                {d.reason && <span className="text-xs text-red-400 truncate">— {d.reason}</span>}
              </div>
              <button
                onClick={() => removeDate(d.id)}
                className="text-red-400 hover:text-red-700 p-1 rounded hover:bg-red-100 transition"
                title="Remove"
              >
                <IconX />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
