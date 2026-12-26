import type { Metadata } from 'next';
import LandingNavbar from '@/src/components/layout/LandingNavbar';
import FloatingBackToTop from '@/src/components/layout/FloatingBackToTheTop';
import FooterWithContact from '@/src/features/landing/components/FooterWithContact';
import AboutContent from '@/src/features/landing/components/AboutContent';

export const metadata: Metadata = {
  title: 'About & RAG Architecture — Istifsar AI',
  description:
    'The origin story, RAG and GraphRAG architecture fundamentals, interactive retrieval simulation, and literature behind Istifsar AI.',
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <LandingNavbar />

      <main className="flex-1">
        <AboutContent />
      </main>

      <FooterWithContact />
      <FloatingBackToTop />
    </div>
  );
}
