'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, KeyRound, Loader2, Lock, User, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (username: string) => void;
}

export function LoginModal({ open, onClose, onSuccess }: LoginModalProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Invalid username or password.');
      } else {
        setUsername('');
        setPassword('');
        onSuccess(data.username as string);
      }
    } catch {
      setError('Network error while signing in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="login-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1e1916]/50 p-4 backdrop-blur-md"
        >
          <motion.div
            key="login-card"
            initial={{ opacity: 0, scale: 0.93, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', stiffness: 340, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-[24px] border border-[#e9decb] bg-[#fffdf9] p-6 shadow-2xl sm:rounded-[28px] sm:p-8"
          >
            {/* Subtle decorative ring */}
            <div className="pointer-events-none absolute -right-14 -top-14 h-36 w-36 rounded-full border border-dashed border-champagne-300/70" />

            <button
              type="button"
              onClick={onClose}
              aria-label="Close login modal"
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-[#e9decb] bg-white text-ink-500 transition hover:rotate-90 hover:text-ink-900"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-champagne-100 to-rosewood-100 text-champagne-600 shadow-sm">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-serif text-2xl font-bold leading-none text-ink-900">
                  Member Login
                </h2>
                <p className="mt-1 text-xs text-ink-500">
                  Sign in to unlock VL Creations prices &amp; offers
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-widest text-ink-500">
                  Username
                </label>
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                  <input
                    type="text"
                    required
                    autoFocus
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setError(null);
                    }}
                    placeholder="Enter username"
                    autoComplete="username"
                    className="w-full rounded-2xl border border-[#e3d4bc] bg-ivory-100 py-2.5 pl-10 pr-4 text-base text-ink-900 outline-none transition focus:border-champagne-500 focus:bg-white focus:ring-2 focus:ring-champagne-200/60 sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-widest text-ink-500">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError(null);
                    }}
                    placeholder="Enter password"
                    autoComplete="current-password"
                    className="w-full rounded-2xl border border-[#e3d4bc] bg-ivory-100 py-2.5 pl-10 pr-10 text-base text-ink-900 outline-none transition focus:border-champagne-500 focus:bg-white focus:ring-2 focus:ring-champagne-200/60 sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-700"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 ring-1 ring-rose-200/70">
                  {error}
                </p>
              )}

              <motion.button
                type="submit"
                whileTap={{ scale: 0.98 }}
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2e2622] to-[#4c3c34] px-5 py-3 text-sm font-semibold text-white shadow-gold transition hover:from-champagne-600 hover:to-champagne-500 disabled:opacity-55"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
                {submitting ? 'Signing In...' : 'Login to View Prices'}
              </motion.button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
