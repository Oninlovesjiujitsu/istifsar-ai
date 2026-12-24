'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/src/lib/supabase/client';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  AlertCircleIcon,
  ViewIcon,
  ViewOffSlashIcon,
} from '@hugeicons/core-free-icons';
import GoogleAuthButton from './GoogleAuthButton';

type Props = {
  initialError?: string | null;
};

const inputClasses =
  'block w-full h-11 rounded-lg border border-border bg-background px-4 text-sm font-sans text-foreground placeholder:text-muted-foreground/60 transition-colors duration-150 focus-visible:outline-none focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-primary/20';

export default function LoginForm({ initialError = null }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      let role = (data.session?.user.app_metadata?.role as string) ?? 'reader';

      // Fallback: if the JWT hook hasn't synced the role, query profiles directly
      if (role === 'reader' && data.session?.user.id) {
        try {
          const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', data.session.user.id)
            .single();
          if (profile?.role) role = profile.role;
        } catch {
          // use JWT role as-is
        }
      }

      if (role === 'admin') {
        window.location.href = '/admin';
      } else if (role === 'verified_historian') {
        window.location.href = '/dashboard';
      } else {
        window.location.href = '/explore';
      }
    }
  }

  return (
    <div className="space-y-6">
      <GoogleAuthButton onError={(err) => setError(err || null)} />

      <div className="relative flex items-center justify-center">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <span className="w-full border-t border-border" />
        </div>
        <span className="relative bg-card px-3 text-xs font-sans text-muted-foreground">
          Or with email
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-sans text-destructive flex items-start gap-2 leading-relaxed"
        >
          <HugeiconsIcon icon={AlertCircleIcon} size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <label
            htmlFor="email"
            className="block text-xs font-sans font-medium text-foreground"
          >
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@institution.edu"
            className={inputClasses}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="password"
              className="block text-xs font-sans font-medium text-foreground"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-sans text-muted-foreground hover:text-foreground transition-colors duration-150 underline underline-offset-4 decoration-border hover:decoration-foreground"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className={`${inputClasses} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 transition-colors duration-150 cursor-pointer"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              <HugeiconsIcon
                icon={showPassword ? ViewOffSlashIcon : ViewIcon}
                size={16}
              />
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full h-11 inline-flex items-center justify-center rounded-lg bg-primary text-primary-foreground font-sans text-sm font-medium hover:bg-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50 cursor-pointer"
        >
          {loading ? 'Signing in' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
