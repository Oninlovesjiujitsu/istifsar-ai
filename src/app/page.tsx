import LandingNavbar from '@/src/components/layout/LandingNavbar';
import ArchiveBookshelfSilhouette from '@/src/components/layout/ArchiveBookshelfSilhouette';
import FloatingBackToTop from '@/src/components/layout/FloatingBackToTheTop';
import LandingPageAuthRedirect from '@/src/components/layout/LandingPageAuthRedirect';
import FooterWithContact from '@/src/features/landing/components/FooterWithContact';
import HeroSection from '@/src/features/landing/components/HeroSection';
import PlatformPillarsSection from '@/src/features/landing/components/PlatformPillarsSection';
import GraphRAGArchitectureSection from '@/src/features/landing/components/GraphRAGArchitectureSection';
import AgoncilloSection from '@/src/features/landing/components/AgoncilloSection';
import PersonaSection from '@/src/features/landing/components/PersonaSection';
import ArchiveCatalog from '@/src/features/archive/components/ArchiveCatalog';
import BoundariesSection from '@/src/features/landing/components/BoundariesSection';
import HistoriansSection from '@/src/features/landing/components/HistoriansSection';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <LandingPageAuthRedirect />
      <LandingNavbar />

      <main>
        <HeroSection />
        <PlatformPillarsSection />
        <GraphRAGArchitectureSection />
        <AgoncilloSection />
        <PersonaSection />
        <ArchiveCatalog />
        <BoundariesSection />
        <HistoriansSection />
      </main>

      <ArchiveBookshelfSilhouette variant="anchored" />
      <FooterWithContact />
      <FloatingBackToTop />
    </div>
  );
}
