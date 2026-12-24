export const ROUTE_TITLES: Array<{ pattern: RegExp; title: string }> = [
  { pattern: /^\/$/, title: 'Dashboard' },
  { pattern: /^\/dashboard\/pricing/, title: 'Preços Praticados' },
  { pattern: /^\/dashboard/, title: 'Dashboard' },
  { pattern: /^\/clients/, title: 'Clientes' },
  { pattern: /^\/budgets/, title: 'Orçamentos' },
  { pattern: /^\/kanban/, title: 'Kanban (Produção)' },
  { pattern: /^\/production/, title: 'Produção' },
  { pattern: /^\/schedule/, title: 'Agenda' },
  { pattern: /^\/installs/, title: 'Instalação' },
  { pattern: /^\/finance/, title: 'Financeiro' },
  { pattern: /^\/fiscal/, title: 'Notas Fiscais' },
  { pattern: /^\/config\/templates/, title: 'Modelos de Orçamento' },
  { pattern: /^\/config\/reference-photos/, title: 'Fotos de Referência' },
  { pattern: /^\/config\/ai-performance/, title: 'Desempenho da IA' },
  { pattern: /^\/config/, title: 'Configurações' },
  { pattern: /^\/admin/, title: 'Administração' },
  { pattern: /^\/team/, title: 'Equipe Técnica' },
  { pattern: /^\/users/, title: 'Usuários' },
  { pattern: /^\/privacy/, title: 'Privacidade' },
  { pattern: /^\/purchases/, title: 'Compras' },
  { pattern: /^\/visits/, title: 'Medição' },
  { pattern: /^\/gdpr/, title: 'LGPD' },
  { pattern: /^\/backup/, title: 'Backup' },
  { pattern: /^\/health/, title: 'Saúde do Sistema' },
  { pattern: /^\/profile/, title: 'Meu Perfil' },
  { pattern: /^\/servicos/, title: 'Serviços' },
  { pattern: /^\/contato/, title: 'Contato' },
];

export function getPageTitle(pathname: string): string {
  const route = ROUTE_TITLES.find(r => r.pattern.test(pathname));
  return route?.title || 'KM Vidraçaria';
}
