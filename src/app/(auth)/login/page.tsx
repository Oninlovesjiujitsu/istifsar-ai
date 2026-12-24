import AuthShell from '@/src/features/auth/components/AuthShell';
import LoginForm from '@/src/features/auth/components/LoginForm';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Sign in — Istifsar AI' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const initialError =
    error === 'auth_callback_failed'
      ? 'Authentication failed. Try signing in again.'
      : null;

  return (
    <AuthShell
      mode="login"
      formTitle="Sign in"
      formSubtitle="Access saved inquiries, active debates, and indexed sources"
    >
      <LoginForm initialError={initialError} />
    </AuthShell>
  );
}
