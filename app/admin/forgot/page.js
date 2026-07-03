'use client';
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';

// Same fallback pattern already used in lib/notify.js / lib/unsubscribe.js / app/api/email —
// never hardcode localhost. fiestacatering.example and www.fiestacatering.example are both attached as
// custom domains on the Vercel project (confirmed live), so NEXT_PUBLIC_SITE_URL should be
// set to https://fiestacatering.example in production; this fallback only covers local/dev runs.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export default function AdminForgotPassword() {
  const router = useRouter();
  // 'request'   — ask for the admin's email
  // 'verifying' — landed here from the emailed link, waiting on the SDK to exchange the
  //               recovery token for a session (fires the PASSWORD_RECOVERY auth event)
  // 'reset'     — recovery session confirmed, show the new-password form
  // 'invalid'   — link was bad/expired (no PASSWORD_RECOVERY event within a few seconds)
  const [mode, setMode] = useState('request');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [requestSent, setRequestSent] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  useEffect(() => {
    if (!supabase) return;

    // Avoid a flash of the "request" form while the SDK is still exchanging the token —
    // the recovery link always carries type=recovery (hash or query, depending on flow).
    if (window.location.href.includes('type=recovery')) setMode('verifying');

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setMode('reset');
    });

    // If the link is invalid/expired, PASSWORD_RECOVERY never fires — don't leave the page
    // stuck on "verifying" forever.
    const timeout = setTimeout(() => {
      setMode((m) => (m === 'verifying' ? 'invalid' : m));
    }, 6000);

    return () => {
      sub.subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  const handleRequest = async (e) => {
    e.preventDefault();
    if (!supabase) { setError('Supabase is not configured.'); return; }
    setLoading(true);
    setError('');
    await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${SITE_URL}/admin/forgot`,
    });
    // Always show success, whether or not the email matches an account — don't let this
    // form be used to enumerate admin accounts.
    setRequestSent(true);
    setLoading(false);
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match.'); return; }
    setLoading(true);
    const { error: updateErr } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updateErr) { setError(updateErr.message); return; }
    setResetDone(true);
    setTimeout(() => router.push('/admin'), 2000);
  };

  return (
    <div className="min-h-screen bg-[#fffaf5] flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl shadow-xl border border-[#fce7d2] p-10 w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-[#ea580c]/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-7 h-7 text-[#ea580c]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM6 21v-2a4 4 0 014-4h4a4 4 0 014 4v2M16 7a2 2 0 11-4 0" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16.5 14.5l2.5 2.5m0 0l1.5-1.5m-1.5 1.5L17.5 19" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-[#1f140f]">Reset Admin Password</h1>
          <p className="text-gray-500 mt-1 text-sm">Fiesta Catering Co. Dashboard</p>
        </div>

        {/* ── Request a reset email ──────────────────────────────────────── */}
        {mode === 'request' && !requestSent && (
          <form onSubmit={handleRequest} className="space-y-5">
            <p className="text-sm text-gray-500">
              Enter your admin email and we'll send you a link to reset your password.
            </p>
            <div>
              <label className="block text-sm font-bold text-[#1f140f] mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-4 rounded-xl border border-[#fce7d2] focus:outline-none focus:border-[#ea580c] text-[#1f140f]"
                placeholder="admin@example.com"
                required
                autoComplete="email"
              />
            </div>
            {error && (
              <p className="text-red-600 text-sm bg-red-50 border border-red-200 p-3 rounded-lg">{error}</p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#ea580c] text-white py-4 rounded-xl font-bold hover:bg-[#c2410c] transition disabled:opacity-70 text-base"
            >
              {loading ? 'Sending…' : 'Send Reset Link'}
            </button>
          </form>
        )}

        {mode === 'request' && requestSent && (
          <div className="text-center space-y-4">
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
            </div>
            <p className="text-sm text-gray-600">
              If that email matches an admin account, a reset link is on its way. Check your inbox.
            </p>
          </div>
        )}

        {/* ── Waiting for the recovery link to be verified ───────────────── */}
        {mode === 'verifying' && (
          <p className="text-center text-sm text-gray-500">Verifying your reset link…</p>
        )}

        {/* ── Link invalid or expired ─────────────────────────────────────── */}
        {mode === 'invalid' && (
          <div className="text-center space-y-4">
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 p-3 rounded-lg">
              This reset link is invalid or has expired.
            </p>
            <button
              onClick={() => { setMode('request'); setRequestSent(false); }}
              className="text-[#ea580c] font-bold text-sm hover:underline"
            >
              Request a new link
            </button>
          </div>
        )}

        {/* ── Set new password ────────────────────────────────────────────── */}
        {mode === 'reset' && !resetDone && (
          <form onSubmit={handleReset} className="space-y-5">
            <p className="text-sm text-gray-500">Choose a new password for your admin account.</p>
            <div>
              <label className="block text-sm font-bold text-[#1f140f] mb-2">New Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full p-4 rounded-xl border border-[#fce7d2] focus:outline-none focus:border-[#ea580c] text-[#1f140f]"
                placeholder="••••••••"
                required
                autoComplete="new-password"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-[#1f140f] mb-2">Confirm Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full p-4 rounded-xl border border-[#fce7d2] focus:outline-none focus:border-[#ea580c] text-[#1f140f]"
                placeholder="••••••••"
                required
                autoComplete="new-password"
              />
            </div>
            {error && (
              <p className="text-red-600 text-sm bg-red-50 border border-red-200 p-3 rounded-lg">{error}</p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#ea580c] text-white py-4 rounded-xl font-bold hover:bg-[#c2410c] transition disabled:opacity-70 text-base"
            >
              {loading ? 'Updating…' : 'Update Password'}
            </button>
          </form>
        )}

        {mode === 'reset' && resetDone && (
          <div className="text-center space-y-4">
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
            </div>
            <p className="text-sm text-gray-600">Password updated. Taking you to the dashboard…</p>
          </div>
        )}

        <p className="text-center text-xs text-gray-400 mt-6">
          <a href="/admin/login" className="hover:text-[#ea580c]">Back to login</a>
        </p>
      </div>
    </div>
  );
}
