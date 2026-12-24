import AuthShell from '@/src/features/auth/components/AuthShell';
import ForgotPasswordForm from '@/src/features/auth/components/ForgotPasswordForm';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Reset password — Istifsar AI' };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      mode="forgot"
      formTitle="Reset password"
      formSubtitle="Enter your email address to receive a recovery link"
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
