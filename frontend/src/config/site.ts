const MENSAGEM_DEMONSTRACAO = 'Olá! Quero uma demonstração do HefoClass.';

export const SITE = {
  name: 'HefoClass',
  domain: 'xn--kmvidraaria-s9a.com.br',
  url: import.meta.env.VITE_SITE_URL || 'https://xn--kmvidraaria-s9a.com.br',
  title: 'HefoClass, sistema para vidraçarias',
  description: 'Orçamento, produção, agenda e financeiro da sua vidraçaria num lugar só.',
  keywords: 'sistema para vidraçaria, orçamento de vidraçaria, gestão de vidraçaria, HefoClass',
  ogImage: '/og-image.png',
  gaId: import.meta.env.VITE_GA_MEASUREMENT_ID || '',
  phone: '71989211292',
  phoneDisplay: '(71) 98921-1292',
  whatsappUrl: `https://wa.me/5571989211292?text=${encodeURIComponent(MENSAGEM_DEMONSTRACAO)}`,
} as const;
