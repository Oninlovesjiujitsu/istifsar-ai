import AuthShell from '@/src/features/auth/components/AuthShell';
import SignUpForm, { type SignUpRole } from '@/src/features/auth/components/SignUpForm';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Create account — Istifsar AI' };

export default async function SignUpPage({
  searchParams,
}: {
  searchParams?: Promise<{ role?: string }>;
}) {
  const resolved = searchParams ? await searchParams : {};
  const initialRole: SignUpRole =
    resolved?.role === 'historian' ? 'historian' : 'enthusiast';

  return (
    <AuthShell
      mode="signup"
      formTitle="Create an account"
      formSubtitle="Register as a reader or apply for verified historian access"
    >
      <SignUpForm initialRole={initialRole} />
    </AuthShell>
  );
}
