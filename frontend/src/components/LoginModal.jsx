import { useState } from 'react';
import { Lock, Loader2, LogIn, AlertCircle } from 'lucide-react';
import { postAdminLogin, ADMIN_TOKEN_KEY } from '../api';
import { Alert, AlertTitle, AlertDescription } from './ui/alert';

export default function LoginModal({ onSuccess }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Masukkan username dan password.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data } = await postAdminLogin({ username: username.trim(), password });
      localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
      onSuccess(data.username);
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal login admin.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FCF5EB] px-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-900/10 bg-white p-6 shadow-md sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-sm">
            <Lock size={22} />
          </div>
          <h1 className="text-lg font-bold text-slate-900">Login Admin Dashboard</h1>
          <p className="mt-1 text-xs text-slate-500">
            WA Broadcast &amp; OTP — Satya Terra Bhinneka
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="admin-user" className="mb-1 block text-xs font-semibold text-slate-700">
              Username
            </label>
            <input
              id="admin-user"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <div>
            <label htmlFor="admin-pass" className="mb-1 block text-xs font-semibold text-slate-700">
              Password
            </label>
            <input
              id="admin-pass"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Default: admin123"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Login Gagal</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}
            {loading ? 'Memeriksa...' : 'Masuk Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
