import { SeoHead } from '../../components/shared/SeoHead';
import { LandingNavbar } from '../../components/landing/LandingNavbar';
import { HeroSection } from '../../components/landing/HeroSection';
import { FeaturesGrid } from '../../components/landing/FeaturesGrid';
import { TestimonialsSection } from '../../components/landing/TestimonialsSection';
import { CtaSection } from '../../components/landing/CtaSection';
import { LandingFooter } from '../../components/landing/LandingFooter';
import { CookieConsent } from '../../components/CookieConsent';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <SeoHead path="/" />
      <LandingNavbar />
      <main>
        <HeroSection />
        <FeaturesGrid />
        <TestimonialsSection />
        <CtaSection />
      </main>
      <LandingFooter />
      <CookieConsent />
    </div>
  );
}