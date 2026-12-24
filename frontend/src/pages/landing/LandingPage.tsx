import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { SeoHead } from '../../components/shared/SeoHead';
import { LandingNavbar } from '../../components/landing/LandingNavbar';
import { HeroSection } from '../../components/landing/HeroSection';
import { StorySection } from '../../components/landing/StorySection';
import { CtaSection } from '../../components/landing/CtaSection';
import { LandingFooter } from '../../components/landing/LandingFooter';
import { useMotionMode } from '../../components/landing/useMotionMode';
import { CookieConsent } from '../../components/CookieConsent';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export function LandingPage() {
  const mode = useMotionMode();
  return (
    <div className="min-h-screen bg-paper text-ink">
      <SeoHead path="/" />
      <LandingNavbar />
      <main>
        <HeroSection mode={mode} />
        <StorySection mode={mode} />
        <CtaSection />
      </main>
      <LandingFooter />
      <CookieConsent />
    </div>
  );
}

export default LandingPage;
