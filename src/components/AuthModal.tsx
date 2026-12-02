import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import { getSupabase } from '../lib/supabase';
import { RaLogo } from './RaLogo';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  message?: string;
}

type AuthMode = 'signin' | 'signup';

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, message }) => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setNotice(null);
      setLoading(false);
    }
  }, [isOpen, mode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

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
        setError(
          'Cloud sync is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment secrets to enable sign-in.'
        );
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
        setPassword('');
        onClose();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
        });
        if (signUpError) {
          setError(signUpError.message);
          return;
        }
        setPassword('');
        if (data.session) {
          onClose();
        } else {
          setNotice(
            'Account created. Check your inbox to confirm your email address, then sign in.'
          );
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to complete authentication. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#FAF9F6] dark:bg-[#1E1D1A] border border-[#E6E2D8] dark:border-[#33302B] shadow-[0_20px_50px_rgba(0,0,0,0.22)] overflow-hidden"
      >
        <div className="flex items-start justify-between px-6 pt-5 pb-4 border-b border-[#E6E2D8] dark:border-[#2E2C27]">
          <div className="flex items-center gap-3">
            <RaLogo size="sm" />
            <div>
              <h2
                id="auth-modal-title"
                className="font-serif text-xl font-medium text-[#1C1B18] dark:text-[#F2EFE9]"
              >
                {mode === 'signin' ? 'Sign in to RA' : 'Create your account'}
              </h2>
              <p className="text-xs text-[#666258] dark:text-[#A8A297] mt-0.5">
                {message || 'Sync conversations and preferences across devices.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6 transition-colors cursor-pointer"
            aria-label="Close sign in dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-5">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EFECE5] dark:bg-[#262420] border border-[#E5E0D6] dark:border-[#33302B]">
            <button
              type="button"
              onClick={() => setMode('signin')}
              className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'signin'
                  ? 'bg-[#FFFFFF] dark:bg-[#36332D] text-[#1C1B18] dark:text-[#F2EFE9] shadow-xs'
                  : 'text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'signup'
                  ? 'bg-[#FFFFFF] dark:bg-[#36332D] text-[#1C1B18] dark:text-[#F2EFE9] shadow-xs'
                  : 'text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9]'
              }`}
            >
              Create Account
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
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
              className="flex items-start gap-2.5 p-3 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/25 text-xs text-[#166534] dark:text-[#86EFAC] leading-relaxed"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#16A34A] dark:text-[#4ADE80]" />
              <span>{notice}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="ra-auth-email"
              className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F2EFE9] mb-1.5"
            >
              Email
            </label>
            <input
              id="ra-auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl bg-[#FFFFFF] dark:bg-[#262420] border border-[#DFDAD0] dark:border-[#36332D] px-3.5 py-2.5 text-sm text-[#1C1B18] dark:text-[#F2EFE9] placeholder:text-[#8A8579] dark:placeholder:text-[#736E66] focus:outline-none focus:border-[#B85A3A] dark:focus:border-[#D47452] transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="ra-auth-password"
              className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F2EFE9] mb-1.5"
            >
              Password
            </label>
            <input
              id="ra-auth-password"
              type="password"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signin' ? 'Enter your password' : 'At least 6 characters'}
              className="w-full rounded-xl bg-[#FFFFFF] dark:bg-[#262420] border border-[#DFDAD0] dark:border-[#36332D] px-3.5 py-2.5 text-sm text-[#1C1B18] dark:text-[#F2EFE9] placeholder:text-[#8A8579] dark:placeholder:text-[#736E66] focus:outline-none focus:border-[#B85A3A] dark:focus:border-[#D47452] transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#B85A3A] hover:bg-[#A04B2E] dark:bg-[#D47452] dark:hover:bg-[#E08362] text-white dark:text-[#1A1917] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{mode === 'signin' ? 'Sign In' : 'Create Account'}</span>
          </button>

          <p className="text-center text-xs text-[#8A8579] dark:text-[#8F897E] pt-1">
            You can also continue using RA locally without an account.
          </p>
        </form>
      </div>
    </div>
  );
};