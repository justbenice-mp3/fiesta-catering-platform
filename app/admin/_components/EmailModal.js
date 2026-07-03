'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function EmailModal({ type, quote, selectedQuotes, onClose, onSent }) {
  const isBroadcast = type === 'broadcast';
  const recipients  = isBroadcast ? selectedQuotes : [quote];

  const defaultSubject = isBroadcast
    ? 'A message from Fiesta Catering Co.'
    : `Your Quote ${quote?.quote_id} — Fiesta Catering Co.`;

  const defaultMessage = isBroadcast
    ? ''
    : `Hi ${quote?.customer_name?.split(' ')[0] || 'there'},\n\nThank you for reaching out to Fiesta Catering Co.!\n\n`;

  const [subject, setSubject] = useState(defaultSubject);
  const [message, setMessage] = useState(defaultMessage);
  const [sending, setSending] = useState(false);
  const [error, setError]     = useState('');

  const handleSend = async () => {
    if (!subject.trim() || !message.trim()) {
      setError('Subject and message are required.');
      return;
    }
    setSending(true);
    setError('');

    const payload = isBroadcast
      ? {
          type: 'broadcast',
          bcc:  recipients.map(q => q.email),
          subject,
          message,
        }
      : {
          type: 'individual',
          to:   quote.email,
          subject,
          message,
          quote: {
            quote_id:     quote.quote_id,
            event_date:   quote.event_date,
            guest_count:  quote.guest_count,
            package_name: quote.package_name,
            total:        quote.total,
            proteins:     [quote.meat_1, quote.meat_2, quote.meat_3, quote.meat_4].filter(Boolean),
          },
        };

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('/api/email', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token || ''}` },
        body:    JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Send failed');
      onSent?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl w-full max-w-xl">

        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-gray-100">
          <div>
            <h2 className="font-bold text-[#1f140f] text-lg">
              {isBroadcast ? `Broadcast to ${recipients.length} customer${recipients.length !== 1 ? 's' : ''}` : `Email ${quote?.customer_name}`}
            </h2>
            {isBroadcast ? (
              <p className="text-xs text-gray-400 mt-0.5">Recipients are BCC'd — they cannot see each other.</p>
            ) : (
              <p className="text-xs text-gray-400 mt-0.5">To: {quote?.email}</p>
            )}
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 text-2xl leading-none">×</button>
        </div>

        {/* Broadcast recipient chips */}
        {isBroadcast && (
          <div className="px-6 py-3 border-b border-gray-100 bg-gray-50">
            <p className="text-xs font-semibold text-gray-500 mb-2">BCC Recipients:</p>
            <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
              {recipients.map(q => (
                <span key={q.id} className="bg-white border border-gray-200 text-gray-700 text-xs px-2 py-0.5 rounded-full">
                  {q.customer_name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Form */}
        <div className="p-6 space-y-4">
          <div>
            <label className="text-xs font-bold text-gray-600 block mb-1.5">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={e => setSubject(e.target.value)}
              className="w-full p-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-[#ea580c]"
              placeholder="Email subject…"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-600 block mb-1.5">Message</label>
            <textarea
              value={message}
              onChange={e => setMessage(e.target.value)}
              rows={7}
              className="w-full p-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-[#ea580c] resize-none"
              placeholder="Write your message here…"
            />
            <p className="text-xs text-gray-400 mt-1">Plain text. Your contact info is automatically included in the footer.</p>
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2">{error}</p>
          )}

          <div className="flex justify-between items-center pt-2">
            <button
              onClick={onClose}
              className="text-sm font-semibold text-gray-500 hover:text-gray-700"
            >
              Cancel
            </button>
            <button
              onClick={handleSend}
              disabled={sending}
              className="bg-[#ea580c] text-white px-8 py-2.5 rounded-xl font-bold text-sm hover:bg-[#c2410c] transition disabled:opacity-60"
            >
              {sending ? 'Sending…' : isBroadcast ? `Send to ${recipients.length}` : 'Send Email'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
