import { SeoHead } from '../../components/shared/SeoHead';
import { LandingNavbar } from '../../components/landing/LandingNavbar';
import { HeroSection } from '../../components/landing/HeroSection';
import { PortfolioSection } from '../../components/landing/PortfolioSection';
import { FeaturesGrid } from '../../components/landing/FeaturesGrid';
import { ProcessSection } from '../../components/landing/ProcessSection';
import { CredibilitySection } from '../../components/landing/CredibilitySection';
import { CtaSection } from '../../components/landing/CtaSection';
import { LandingFooter } from '../../components/landing/LandingFooter';
import { CookieConsent } from '../../components/CookieConsent';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <SeoHead path="/" />
      <LandingNavbar />
      <main>
        <HeroSection />
        <PortfolioSection />
        <FeaturesGrid />
        <ProcessSection />
        <CredibilitySection />
        <CtaSection />
      </main>
      <LandingFooter />
      <CookieConsent />
    </div>
  );
}