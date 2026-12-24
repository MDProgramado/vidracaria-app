import ReactGA from 'react-ga4';
import { SITE } from './site';

export const initGA = () => {
  if (SITE.gaId && import.meta.env.PROD) {
    ReactGA.initialize(SITE.gaId);
  }
};

export const trackPageView = (path: string) => {
  if (SITE.gaId && import.meta.env.PROD) {
    ReactGA.send({ hitType: 'pageview', page: path });
  }
};
