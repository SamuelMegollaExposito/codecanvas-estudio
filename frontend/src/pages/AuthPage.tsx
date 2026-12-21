import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Logo } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { ApiError } from '@/lib/api';

/** Login and register in one component (`mode`), with a one-click demo account. */
export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') ?? '/';
  const [form, setForm] = useState({ identifier: '', username: '', email: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (override?: { identifier: string; password: string }) => {
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login' || override) {
        const creds = override ?? { identifier: form.identifier, password: form.password };
        await login(creds.identifier, creds.password);
      } else {
        await register({ username: form.username, email: form.email, password: form.password });
      }
      // Only allow internal redirects (prevents open-redirect via ?next=https://evil.com).
      navigate(next.startsWith('/') && !next.startsWith('//') ? next : '/');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const input = (key: keyof typeof form, label: string, type = 'text', autoComplete?: string) => (
    <label className="block">
      <span className="mb-1.5 block text-[13px] text-muted">{label}</span>
      <input
        className="input h-10"
        type={type}
        autoComplete={autoComplete}
        required
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
    </label>
  );

  return (
    <div className="bg-grid relative grid min-h-screen place-items-center px-4">
      <div className="pointer-events-none absolute left-1/4 top-1/4 h-80 w-80 rounded-full bg-accent/20 blur-[100px]" />
      <div className="pointer-events-none absolute bottom-1/4 right-1/4 h-72 w-72 rounded-full bg-cyan/15 blur-[100px]" />
      <div className="relative w-full max-w-sm animate-scale-in">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="rounded-2xl border border-line bg-surface/90 p-7 shadow-2xl backdrop-blur-xl">
          <h1 className="text-xl font-semibold tracking-tight">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {mode === 'login'
              ? 'Sign in to like, fork and publish.'
              : 'Join and start sharing live components.'}
          </p>
          <form
            className="mt-6 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {mode === 'login' ? (
              input('identifier', 'Email or username', 'text', 'username')
            ) : (
              <>
                {input('username', 'Username', 'text', 'username')}
                {input('email', 'Email', 'email', 'email')}
              </>
            )}
            {input(
              'password',
              'Password',
              'password',
              mode === 'login' ? 'current-password' : 'new-password',
            )}
            {error && (
              <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
                {error}
              </p>
            )}
            <Button
              type="submit"
              variant="primary"
              className="w-full justify-center"
              loading={loading}
            >
              {mode === 'login' ? 'Sign in' : 'Create account'}
            </Button>
          </form>
          {mode === 'login' && (
            <button
              onClick={() => void submit({ identifier: 'demo', password: 'codecanvas123' })}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-accent/40 py-2 text-sm text-accent hover:bg-accent/10"
            >
              <Sparkles className="h-4 w-4" /> Continue with the demo account
            </button>
          )}
        </div>
        <p className="mt-5 text-center text-sm text-muted">
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <Link
            to={mode === 'login' ? '/register' : '/login'}
            className="font-medium text-accent hover:underline"
          >
            {mode === 'login' ? 'Sign up' : 'Sign in'}
          </Link>
        </p>
      </div>
    </div>
  );
}
