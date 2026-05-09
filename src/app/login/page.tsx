'use client';

import { useEffect, useState } from 'react';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // If already logged in, redirect
    fetch('/api/auth/me').then(r => {
      if (r.ok) window.location.replace('/admin');
    }).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (data.success) {
        window.location.assign('/admin');
      } else {
        setError(data.message || 'Invalid credentials');
      }
    } catch {
      setError('Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ds-page-bg flex items-center justify-center min-h-screen" style={{ background: 'var(--bg)' }}>
      <div className="w-full max-w-md p-8 ds-card rounded-2xl space-y-6">
        <div className="text-center">
          <div className="w-12 h-12 bg-[var(--accent)] rounded-xl flex items-center justify-center mx-auto mb-4">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#181c11" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 17H3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v3m0 0v2m4 6h2m-2 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm-8-5h6m-6 4h3" />
            </svg>
          </div>
          <h2 className="text-3xl font-extrabold" style={{ color: 'var(--text)' }}>
            Dynamic Logistics
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>Admin Panel</p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>Email</label>
            <input
              type="email"
              required
              className="w-full px-4 py-3 rounded-xl border text-sm"
              style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              placeholder="admin@test.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>Password</label>
            <input
              type="password"
              required
              className="w-full px-4 py-3 rounded-xl border text-sm"
              style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              placeholder="admin123"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <div className="text-sm text-center px-3 py-2 rounded-lg" style={{ color: 'var(--danger)', background: 'rgba(239,68,68,0.1)' }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl text-sm font-bold transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60"
            style={{ background: 'var(--accent)', color: '#181c11' }}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="text-xs text-center space-y-1" style={{ color: 'var(--muted)' }}>
          <p><strong>Admin:</strong> admin@test.com / admin123</p>
          <p><strong>Merchant:</strong> merchant@test.com / merchant123</p>
          <p><strong>Driver:</strong> driver@test.com / driver123</p>
        </div>
      </div>
    </div>
  );
}
