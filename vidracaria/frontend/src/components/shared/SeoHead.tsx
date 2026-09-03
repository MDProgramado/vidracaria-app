import { Helmet } from 'react-helmet-async';
import { SITE } from '../../config/site';

interface SeoHeadProps {
  title?: string;
  description?: string;
  path?: string;
  image?: string;
  noIndex?: boolean;
}

export function SeoHead({
  title,
  description,
  path,
  image,
  noIndex,
}: SeoHeadProps) {
  const pageTitle = title ? `${title} | ${SITE.name}` : SITE.title;
  const pageDesc = description || SITE.description;
  const pageUrl = path ? `${SITE.url}${path}` : SITE.url;
  const pageImage = image ? `${SITE.url}${image}` : `${SITE.url}${SITE.ogImage}`;

  return (
    <Helmet>
      <title>{pageTitle}</title>
      <meta name="description" content={pageDesc} />
      <link rel="canonical" href={pageUrl} />

      <meta property="og:title" content={pageTitle} />
      <meta property="og:description" content={pageDesc} />
      <meta property="og:url" content={pageUrl} />
      <meta property="og:image" content={pageImage} />

      <meta name="twitter:title" content={pageTitle} />
      <meta name="twitter:description" content={pageDesc} />
      <meta name="twitter:image" content={pageImage} />

      {noIndex && <meta name="robots" content="noindex, nofollow" />}
    </Helmet>
  );
}
