export type ChapterId = 'orcamento' | 'producao' | 'agenda' | 'financeiro';

export interface StoryChapter {
  id: ChapterId;
  label: string;
  title: string;
  text: string;
}

// A vida de um vidro dentro do sistema, na ordem em que acontece.
export const STORY_CHAPTERS: ReadonlyArray<StoryChapter> = [
  {
    id: 'orcamento',
    label: 'Orçamento',
    title: 'Medida na mão, preço na tela.',
    text: 'Digite as medidas ou descreva o serviço. O sistema calcula vidro, acessórios e mão de obra com a sua tabela de preços e gera o PDF para o cliente.',
  },
  {
    id: 'producao',
    label: 'Produção',
    title: 'Cada OS no seu lugar.',
    text: 'Orçamento aprovado vira ordem de serviço. No quadro, você vê o que falta comprar, o que está em corte e o que está pronto para instalar.',
  },
  {
    id: 'agenda',
    label: 'Agenda e instalação',
    title: 'A equipe sabe onde ir.',
    text: 'Visitas e instalações na agenda, sem dois serviços no mesmo horário. O instalador registra as fotos e a assinatura do cliente pelo celular.',
  },
  {
    id: 'financeiro',
    label: 'Financeiro',
    title: 'Você sabe quanto entrou.',
    text: 'Cada pagamento fica ligado à sua OS. Contas a receber e o resumo do mês, sem planilha.',
  },
];
