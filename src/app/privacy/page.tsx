import type { Metadata } from 'next';
import LandingNavbar from '@/src/components/layout/LandingNavbar';
import FloatingBackToTop from '@/src/components/layout/FloatingBackToTheTop';
import FooterWithContact from '@/src/features/landing/components/FooterWithContact';
import PrivacyContent from '@/src/features/landing/components/PrivacyContent';

export const metadata: Metadata = {
  title: 'Privacy Policy — Istifsar AI',
  description:
    'How Istifsar AI protects research inquiries, handles user data, and complies with the Philippine Data Privacy Act (R.A. 10173).',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <LandingNavbar />

      <main className="flex-1">
        <PrivacyContent />
      </main>

      <FooterWithContact />
      <FloatingBackToTop />
    </div>
  );
}
