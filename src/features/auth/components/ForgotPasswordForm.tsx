'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/src/lib/supabase/client';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  AlertCircleIcon,
  CheckmarkCircle02Icon,
} from '@hugeicons/core-free-icons';

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/api/auth/callback?next=/reset-password`,
    });

    if (error) {
      setError(error.message);
    } else {
      setSent(true);
    }
    setLoading(false);
  }

  if (sent) {
    return (
      <div className="space-y-4 py-2">
        <div className="inline-flex items-center gap-2 text-xs font-mono text-sage">
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} />
          <span>Recovery link sent</span>
        </div>
        <div className="space-y-2">
          <h3 className="text-xl font-heading font-normal text-foreground">
            Check your inbox
          </h3>
          <p className="text-sm font-sans text-muted-foreground leading-relaxed">
            If an account exists for{' '}
            <span className="font-medium text-foreground">{email}</span>, a reset link is on its way. Check your spam folder if it does not arrive shortly.
          </p>
        </div>
        <div className="pt-2">
          <Link
            href="/login"
            className="text-xs font-sans font-medium text-foreground hover:text-primary underline underline-offset-4 decoration-border hover:decoration-primary transition-colors duration-150"
          >
            Back to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-sans text-destructive flex items-start gap-2 leading-relaxed"
        >
          <HugeiconsIcon icon={AlertCircleIcon} size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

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
          className="block w-full h-11 rounded-lg border border-border bg-background px-4 text-sm font-sans text-foreground placeholder:text-muted-foreground/60 transition-colors duration-150 focus-visible:outline-none focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-primary/20"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full h-11 inline-flex items-center justify-center rounded-lg bg-primary text-primary-foreground font-sans text-sm font-medium hover:bg-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50 cursor-pointer"
      >
        {loading ? 'Sending link' : 'Send reset link'}
      </button>
    </form>
  );
}
