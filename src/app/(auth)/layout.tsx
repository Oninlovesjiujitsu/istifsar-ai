import { authGuard } from '@/src/lib/supabase/authGuard';

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  await authGuard({ redirectAuthenticated: '/' });

  return (
    <div className="relative min-h-svh w-full bg-background text-foreground">
      {children}
    </div>
  );
}
