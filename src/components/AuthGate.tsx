import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { getSupabase } from '../lib/supabase';
import { RaLogo } from './RaLogo';

interface AuthGateProps {
  onSuccess: () => void;
}

type AuthMode = 'signin' | 'signup';

export const AuthGate: React.FC<AuthGateProps> = ({ onSuccess }) => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    if (mode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    try {
      const supabase = await getSupabase();
      if (!supabase) {
        setError('Cloud sync is not configured. Please set up Supabase to sign in.');
        return;
      }

      if (mode === 'signin') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        onSuccess();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
        });
        if (signUpError) {
          setError(signUpError.message);
          return;
        }
        if (data.session) {
          onSuccess();
        } else if (data.user && !data.session) {
          setNotice(
            'Account created successfully! Please check your email inbox and click the verification link before signing in.'
          );
          setMode('signin');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-dvh w-full items-center justify-center bg-[#FAF9F6] dark:bg-[#1A1917] p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#FFFFFF] dark:bg-[#23211E] border border-[#DFDAD0] dark:border-[#36332D] shadow-[0_20px_50px_rgba(28,27,24,0.1)] p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="mb-3">
            <RaLogo size="lg" />
          </div>
          <h1 className="font-serif text-2xl font-medium tracking-tight text-[#1C1B18] dark:text-[#F2EFE9]">
            RA — AI Workspace
          </h1>
          <p className="text-xs text-[#666258] dark:text-[#A8A297] mt-1">
            Sign in or create an account to access your workspace.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 mb-5 rounded-xl bg-[#EFECE5] dark:bg-[#282622] border border-[#E5E0D6] dark:border-[#33302B]">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
              setNotice(null);
            }}
            className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              mode === 'signin'
                ? 'bg-white dark:bg-[#36332D] text-[#1C1B18] dark:text-[#F2EFE9] shadow-xs'
                : 'text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
              setNotice(null);
            }}
            className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              mode === 'signup'
                ? 'bg-white dark:bg-[#36332D] text-[#1C1B18] dark:text-[#F2EFE9] shadow-xs'
                : 'text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#991B1B] dark:text-[#FCA5A5] leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626] dark:text-[#F87171]" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/25 text-xs text-[#166534] dark:text-[#86EFAC] leading-relaxed"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#16A34A] dark:text-[#4ADE80]" />
              <span>{notice}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F2EFE9] mb-1.5">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl bg-[#FAF9F6] dark:bg-[#1A1917] border border-[#DFDAD0] dark:border-[#36332D] px-3.5 py-2.5 text-sm text-[#1C1B18] dark:text-[#F2EFE9] placeholder:text-[#8A8579] focus:outline-none focus:border-[#B85A3A] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F2EFE9] mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signin' ? 'Enter your password' : 'At least 6 characters'}
              className="w-full rounded-xl bg-[#FAF9F6] dark:bg-[#1A1917] border border-[#DFDAD0] dark:border-[#36332D] px-3.5 py-2.5 text-sm text-[#1C1B18] dark:text-[#F2EFE9] placeholder:text-[#8A8579] focus:outline-none focus:border-[#B85A3A] transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-medium bg-[#B85A3A] hover:bg-[#A04B2E] dark:bg-[#D47452] dark:hover:bg-[#E08362] text-white dark:text-[#1A1917] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{mode === 'signin' ? 'Sign In to Workspace' : 'Create Account'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
