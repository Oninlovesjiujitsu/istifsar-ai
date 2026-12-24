'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import { createClient } from '@/src/lib/supabase/client';
import { signUpHistorian } from '@/src/features/auth/actions';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  AlertCircleIcon,
  CheckmarkCircle02Icon,
  ViewIcon,
  ViewOffSlashIcon,
} from '@hugeicons/core-free-icons';
import { gsap, useGSAP, Flip, GSAP_EASE, MOTION_QUERY } from '@/src/lib/gsap';
import GoogleAuthButton from './GoogleAuthButton';

export type SignUpRole = 'enthusiast' | 'historian';

const ROLE_OPTIONS: Array<{
  value: SignUpRole;
  title: string;
  subtitle: string;
}> = [
  {
    value: 'enthusiast',
    title: 'History enthusiast',
    subtitle: 'Readers and students',
  },
  {
    value: 'historian',
    title: 'Historian',
    subtitle: 'Published researchers',
  },
];

const inputClasses =
  'block w-full h-11 rounded-lg border border-border bg-background px-4 text-sm font-sans text-foreground placeholder:text-muted-foreground/60 transition-colors duration-150 focus-visible:outline-none focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-primary/20';

type Props = {
  initialRole?: SignUpRole;
};

export default function SignUpForm({ initialRole = 'enthusiast' }: Props) {
  const [role, setRole] = useState<SignUpRole>(initialRole);
  const [done, setDone] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [scholarUrl, setScholarUrl] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formScopeRef = useRef<HTMLDivElement>(null);
  const roleHeaderRef = useRef<HTMLDivElement>(null);
  const scholarFieldRef = useRef<HTMLDivElement>(null);
  const roleFlipRef = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const hasMountedRole = useRef(false);

  const supabase = createClient();

  useGSAP(
    () => {
      if (!hasMountedRole.current) {
        hasMountedRole.current = true;
        return;
      }

      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () => {
        if (roleFlipRef.current) {
          Flip.from(roleFlipRef.current, {
            duration: 0.24,
            ease: GSAP_EASE,
            targets: '[data-flip-id="signup-role-pill"]',
          });
          roleFlipRef.current = null;
        }

        if (roleHeaderRef.current) {
          gsap.fromTo(
            roleHeaderRef.current,
            { y: 6, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.24,
              ease: GSAP_EASE,
              clearProps: 'transform,opacity',
            }
          );
        }

        if (role === 'historian' && scholarFieldRef.current) {
          gsap.fromTo(
            scholarFieldRef.current,
            { y: 6, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.24,
              ease: GSAP_EASE,
              clearProps: 'transform,opacity',
            }
          );
        }
      });

      return () => {
        roleFlipRef.current = null;
      };
    },
    { scope: formScopeRef, dependencies: [role] }
  );

  function handleRoleChange(nextRole: SignUpRole) {
    if (nextRole === role) return;
    const pill = formScopeRef.current?.querySelector(
      '[data-flip-id="signup-role-pill"]'
    );
    if (pill) {
      roleFlipRef.current = Flip.getState(pill);
    }
    setError(null);
    setRole(nextRole);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (role === 'historian') {
        await signUpHistorian(displayName, email, password, scholarUrl);
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              display_name: displayName.trim(),
              role_preference: role,
            },
            emailRedirectTo: `${window.location.origin}/api/auth/callback?next=/explore`,
          },
        });
        if (error) throw error;
      }

      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-6 py-2">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-sage">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} />
            <span>{role === 'historian' ? 'Account created' : 'Verification sent'}</span>
          </div>
          <h3 className="text-xl font-heading font-normal text-foreground">
            {role === 'historian' ? 'Sign in to your account' : 'Confirm your email address'}
          </h3>
          {role === 'historian' ? (
            <p className="text-sm font-sans leading-relaxed text-muted-foreground">
              You can sign in now with your email and password. An administrator will review your Google Scholar profile before granting Contributor access.
            </p>
          ) : (
            <p className="text-sm font-sans leading-relaxed text-muted-foreground">
              We sent a verification link to{' '}
              <span className="font-medium text-foreground">{email}</span>.
              Confirm your email, then sign in to start exploring the archive.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <Link
            href="/login"
            className="w-full h-11 inline-flex items-center justify-center rounded-lg bg-primary text-primary-foreground text-sm font-sans font-medium hover:bg-foreground transition-colors duration-150"
          >
            Go to sign in
          </Link>
          <Link
            href="/"
            className="text-center text-xs font-sans text-muted-foreground hover:text-foreground transition-colors duration-150 py-1"
          >
            Return to Istifsar AI
          </Link>
        </div>
      </div>
    );
  }

  const passwordValid = password.length >= 8;

  return (
    <div ref={formScopeRef} className="space-y-6">
      {/* Role Segmented Switcher (Nested radius: outer 8px - 4px padding = 4px inner) */}
      <div className="space-y-2">
        <span className="block text-xs font-sans font-medium text-foreground">
          Account type
        </span>
        <div
          role="tablist"
          aria-label="Account type"
          className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-background p-1"
        >
          {ROLE_OPTIONS.map((option) => {
            const isActive = role === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleRoleChange(option.value)}
                className={`relative rounded-[4px] px-3 py-2 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
                  isActive
                    ? 'text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {isActive && (
                  <span
                    data-flip-id="signup-role-pill"
                    aria-hidden="true"
                    className="absolute inset-0 rounded-[4px] bg-primary"
                  />
                )}
                <span className="relative z-10 block">
                  <span className="block text-xs font-sans font-medium leading-tight">
                    {option.title}
                  </span>
                  <span
                    className={`block text-xs font-sans leading-tight mt-0.5 truncate ${
                      isActive ? 'text-primary-foreground/80' : 'text-muted-foreground'
                    }`}
                  >
                    {option.subtitle}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Role-Specific Entry Section */}
      <div ref={roleHeaderRef}>
        {role === 'enthusiast' ? (
          <div className="space-y-4">
            <GoogleAuthButton
              text="Sign up with Google"
              onError={(err) => setError(err || null)}
            />
            <div className="relative flex items-center justify-center">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <span className="w-full border-t border-border" />
              </div>
              <span className="relative bg-card px-3 text-xs font-sans text-muted-foreground">
                Or register with email
              </span>
            </div>
          </div>
        ) : (
          <p className="rounded-lg border border-border bg-background p-4 text-xs font-sans text-muted-foreground leading-relaxed">
            Historian accounts use email registration and a Google Scholar profile for administrator credential verification.
          </p>
        )}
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
            htmlFor="display-name"
            className="block text-xs font-sans font-medium text-foreground"
          >
            Full name
          </label>
          <input
            id="display-name"
            type="text"
            required
            autoComplete="name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Maria Santos"
            className={inputClasses}
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor="signup-email"
            className="block text-xs font-sans font-medium text-foreground"
          >
            Email address
          </label>
          <input
            id="signup-email"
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
          <label
            htmlFor="signup-password"
            className="block text-xs font-sans font-medium text-foreground"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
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
          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
            <span className={passwordValid ? 'text-sage' : 'text-muted-foreground'}>
              8 characters minimum
            </span>
            {password.length > 0 && (
              <span className={passwordValid ? 'text-sage' : 'text-muted-foreground'}>
                {password.length}/8
              </span>
            )}
          </div>
        </div>

        {role === 'historian' && (
          <div ref={scholarFieldRef} className="space-y-2">
            <label
              htmlFor="scholar-url"
              className="block text-xs font-sans font-medium text-foreground"
            >
              Google Scholar profile
            </label>
            <input
              id="scholar-url"
              type="url"
              required
              value={scholarUrl}
              onChange={(e) => setScholarUrl(e.target.value)}
              placeholder="https://scholar.google.com/citations?user=..."
              className={inputClasses}
            />
            <p className="text-xs font-sans text-muted-foreground leading-relaxed">
              An archive administrator reviews your publications before granting Contributor access.
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full h-11 inline-flex items-center justify-center rounded-lg bg-primary text-primary-foreground font-sans text-sm font-medium hover:bg-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50 cursor-pointer"
        >
          {loading
            ? 'Creating account'
            : role === 'historian'
            ? 'Apply as historian'
            : 'Create account'}
        </button>
      </form>
    </div>
  );
}
