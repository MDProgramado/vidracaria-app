/**
 * Tabela de preços — Salvador/BA (referência SINAPI-BA out/2026 + mercado de
 * Salvador out–nov/2026), a partir da planilha "tabela_precos_vidracaria_salvador_BA".
 *
 * custo = preço pago ao distribuidor/têmpera (coluna "CUSTO BA" / "CUSTO").
 * venda = preço cobrado do cliente em Salvador (coluna "VENDA SSA").
 * Quando a planilha traz uma faixa (ex.: 40–90), usamos o meio da faixa.
 *
 * `origem` diz de onde veio cada valor:
 * - 'planilha': valor direto da planilha;
 * - 'faixa': meio da faixa da planilha;
 * - 'regra': planilha só traz o custo; venda = custo ÷ 0,60 (regra 2 da planilha);
 * - 'derivado': item que a planilha não lista, calculado por uma regra dela
 *   (ex.: verde = fumê, "fumê/verde +20%");
 * - 'mantido': a planilha não tem o item; mantido o valor anterior do sistema.
 *
 * Revalidar a cada 60–90 dias (alumínio e vidro oscilam com LME e câmbio).
 */

export type Origem = 'planilha' | 'faixa' | 'regra' | 'derivado' | 'mantido';

export interface PrecoVidro {
  name: string;
  category: string;
  thickness_mm: number;
  cost_price: number;
  sell_price: number;
  origem: Origem;
}

export interface PrecoAcessorio {
  name: string;
  category: string;
  unit: string;
  cost_price: number;
  sell_price: number;
  origem: Origem;
}

export interface PrecoMaoDeObra {
  name: string;
  charge_type: 'POR_M2' | 'POR_UNIDADE' | 'VALOR_FIXO' | 'POR_METRO_LINEAR';
  base_price: number;
  origem: Origem;
}

export const REFERENCIA = 'SINAPI-BA out/2026 + mercado de Salvador out–nov/2026';

// ── Vidros (R$/m²) — planilha, seção 1 "Vidros (BR x BA)" ──────────────────
export const VIDROS: PrecoVidro[] = [
  { name: 'Comum Incolor 3mm', category: 'Comum', thickness_mm: 3, cost_price: 70, sell_price: 110, origem: 'planilha' },
  { name: 'Comum Incolor 4mm', category: 'Comum', thickness_mm: 4, cost_price: 85, sell_price: 145, origem: 'planilha' },
  { name: 'Comum Incolor 6mm', category: 'Comum', thickness_mm: 6, cost_price: 120, sell_price: 200, origem: 'planilha' },
  { name: 'Comum Incolor 8mm', category: 'Comum', thickness_mm: 8, cost_price: 155, sell_price: 255, origem: 'planilha' },
  { name: 'Comum Incolor 10mm', category: 'Comum', thickness_mm: 10, cost_price: 190, sell_price: 310, origem: 'planilha' },
  { name: 'Temperado Incolor 4mm', category: 'Temperado', thickness_mm: 4, cost_price: 125, sell_price: 210, origem: 'planilha' },
  { name: 'Temperado Incolor 6mm', category: 'Temperado', thickness_mm: 6, cost_price: 155, sell_price: 250, origem: 'planilha' },
  { name: 'Temperado Incolor 8mm', category: 'Temperado', thickness_mm: 8, cost_price: 190, sell_price: 315, origem: 'planilha' },
  { name: 'Temperado Incolor 10mm', category: 'Temperado', thickness_mm: 10, cost_price: 235, sell_price: 385, origem: 'planilha' },
  { name: 'Temperado Incolor 12mm', category: 'Temperado', thickness_mm: 12, cost_price: 300, sell_price: 480, origem: 'planilha' },
  { name: 'Temperado Fumê 6mm', category: 'Temperado', thickness_mm: 6, cost_price: 182, sell_price: 295, origem: 'planilha' },
  { name: 'Temperado Fumê 8mm', category: 'Temperado', thickness_mm: 8, cost_price: 228, sell_price: 375, origem: 'planilha' },
  { name: 'Temperado Fumê 10mm', category: 'Temperado', thickness_mm: 10, cost_price: 285, sell_price: 460, origem: 'planilha' },
  { name: 'Temperado Verde 6mm', category: 'Temperado', thickness_mm: 6, cost_price: 182, sell_price: 295, origem: 'derivado' },
  { name: 'Temperado Verde 8mm', category: 'Temperado', thickness_mm: 8, cost_price: 228, sell_price: 375, origem: 'planilha' },
  { name: 'Temperado Verde 10mm', category: 'Temperado', thickness_mm: 10, cost_price: 285, sell_price: 460, origem: 'derivado' },
  { name: 'Temperado Jateado 8mm', category: 'Temperado', thickness_mm: 8, cost_price: 256, sell_price: 420, origem: 'planilha' },
  { name: 'Temperado Jateado 10mm', category: 'Temperado', thickness_mm: 10, cost_price: 322, sell_price: 520, origem: 'planilha' },
  { name: 'Temperado Serigrafado 8mm', category: 'Temperado', thickness_mm: 8, cost_price: 275, sell_price: 450, origem: 'planilha' },
  { name: 'Temperado Serigrafado 10mm', category: 'Temperado', thickness_mm: 10, cost_price: 345, sell_price: 560, origem: 'planilha' },
  { name: 'Temperado Refletivo 8mm', category: 'Temperado', thickness_mm: 8, cost_price: 247, sell_price: 405, origem: 'planilha' },
  { name: 'Temperado Refletivo 10mm', category: 'Temperado', thickness_mm: 10, cost_price: 310, sell_price: 500, origem: 'planilha' },
  { name: 'Laminado Incolor 8mm', category: 'Laminado', thickness_mm: 8, cost_price: 282, sell_price: 455, origem: 'planilha' },
  { name: 'Laminado Incolor 10mm', category: 'Laminado', thickness_mm: 10, cost_price: 280, sell_price: 520, origem: 'mantido' },
  { name: 'Laminado Incolor 12mm', category: 'Laminado', thickness_mm: 12, cost_price: 350, sell_price: 640, origem: 'mantido' },
  { name: 'Duplo/Insulado 6mm', category: 'Duplo', thickness_mm: 6, cost_price: 280, sell_price: 520, origem: 'mantido' },
  { name: 'Aramado 6mm', category: 'Aramado', thickness_mm: 6, cost_price: 345, sell_price: 560, origem: 'planilha' },
  { name: 'Espelho Cristal 4mm', category: 'Espelho', thickness_mm: 4, cost_price: 215, sell_price: 360, origem: 'planilha' },
  { name: 'Espelho Cristal 6mm', category: 'Espelho', thickness_mm: 6, cost_price: 280, sell_price: 470, origem: 'planilha' },
  { name: 'Espelho Bisotê 4mm', category: 'Espelho', thickness_mm: 4, cost_price: 310, sell_price: 510, origem: 'planilha' },
];

// ── Acessórios — planilha, seções 2 e 3 ─────────────────────────────────────
export const ACESSORIOS: PrecoAcessorio[] = [
  // Kits
  { name: 'Kit Box 2 Folhas', category: 'Kit Completo', unit: 'un', cost_price: 150.1, sell_price: 275, origem: 'planilha' },
  { name: 'Kit Box 4 Folhas', category: 'Kit Completo', unit: 'un', cost_price: 200, sell_price: 390, origem: 'mantido' },
  { name: 'Kit Box Canto', category: 'Kit Completo', unit: 'un', cost_price: 280, sell_price: 540, origem: 'planilha' },
  { name: 'Kit Acessórios Box 8mm', category: 'Kit Completo', unit: 'un', cost_price: 30.91, sell_price: 68, origem: 'planilha' },
  { name: 'Kit Box Pivotante (2 Dobradiças + Puxador)', category: 'Kit Completo', unit: 'un', cost_price: 240, sell_price: 420, origem: 'planilha' },
  { name: 'Kit Porta Pivotante Dupla (c/ Fechadura)', category: 'Kit Completo', unit: 'un', cost_price: 239, sell_price: 440, origem: 'planilha' },
  { name: 'Ferragem Inox 304/316 (Kit Box)', category: 'Kit Completo', unit: 'un', cost_price: 365, sell_price: 650, origem: 'faixa' },
  { name: 'Kit Janela Correr', category: 'Kit Completo', unit: 'un', cost_price: 160, sell_price: 310, origem: 'mantido' },
  { name: 'Kit Janela 4 Folhas', category: 'Kit Completo', unit: 'un', cost_price: 230, sell_price: 440, origem: 'mantido' },
  { name: 'Kit Maxim-Ar', category: 'Kit Completo', unit: 'un', cost_price: 120, sell_price: 230, origem: 'mantido' },
  { name: 'Kit Porta Correr', category: 'Kit Completo', unit: 'un', cost_price: 250, sell_price: 480, origem: 'mantido' },
  // Puxadores
  { name: 'Puxador Cromado Box', category: 'Puxador', unit: 'un', cost_price: 65, sell_price: 145, origem: 'faixa' },
  { name: 'Puxador Alumínio Janela', category: 'Puxador', unit: 'un', cost_price: 22, sell_price: 42, origem: 'mantido' },
  { name: 'Puxador Porta 60cm', category: 'Puxador', unit: 'un', cost_price: 65, sell_price: 145, origem: 'faixa' },
  // Perfis
  { name: 'Perfil Inferior Box', category: 'Perfil', unit: 'un', cost_price: 45, sell_price: 90, origem: 'mantido' },
  { name: 'Perfil Superior Box', category: 'Perfil', unit: 'un', cost_price: 45, sell_price: 90, origem: 'mantido' },
  { name: 'Trilho Superior Porta', category: 'Perfil', unit: 'm', cost_price: 35, sell_price: 68, origem: 'mantido' },
  { name: 'Perfil U Base GC', category: 'Perfil', unit: 'm', cost_price: 28, sell_price: 55, origem: 'mantido' },
  { name: 'Cantoneira Alumínio', category: 'Perfil', unit: 'un', cost_price: 22, sell_price: 45, origem: 'mantido' },
  { name: 'Moldura Alumínio', category: 'Moldura', unit: 'm', cost_price: 23.5, sell_price: 39.17, origem: 'regra' },
  { name: 'Contramarco', category: 'Perfil', unit: 'm', cost_price: 72.5, sell_price: 180, origem: 'faixa' },
  // Vedação
  { name: 'Vedação Fina Box', category: 'Vedação', unit: 'm', cost_price: 3.75, sell_price: 8.5, origem: 'faixa' },
  { name: 'Vedação Escova Janela', category: 'Vedação', unit: 'm', cost_price: 3.75, sell_price: 8.5, origem: 'faixa' },
  { name: 'Vedação Borracha Porta', category: 'Vedação', unit: 'm', cost_price: 6, sell_price: 12, origem: 'mantido' },
  { name: 'Borracha EPDM Fachada', category: 'Vedação', unit: 'm', cost_price: 8, sell_price: 16, origem: 'mantido' },
  // Roldanas (planilha: preço por PAR 12–25 / 28–50 → por unidade)
  { name: 'Roldana Box Simples', category: 'Roldana', unit: 'un', cost_price: 9.25, sell_price: 19.5, origem: 'faixa' },
  { name: 'Roldana Box Canto', category: 'Roldana', unit: 'un', cost_price: 9.25, sell_price: 19.5, origem: 'faixa' },
  { name: 'Roldana Janela', category: 'Roldana', unit: 'un', cost_price: 10, sell_price: 20, origem: 'mantido' },
  { name: 'Roldana Porta', category: 'Roldana', unit: 'un', cost_price: 20, sell_price: 40, origem: 'mantido' },
  // Fechaduras e dobradiças
  { name: 'Fechadura Porta Vidro', category: 'Fechadura', unit: 'un', cost_price: 105, sell_price: 217.5, origem: 'faixa' },
  { name: 'Fechadura Janela', category: 'Fechadura', unit: 'un', cost_price: 29, sell_price: 65, origem: 'faixa' },
  { name: 'Dobradiça Hidráulica Porta Vidro', category: 'Dobradiça', unit: 'un', cost_price: 135, sell_price: 270, origem: 'faixa' },
  // Consumíveis
  { name: 'Silicone Transparente', category: 'Silicone', unit: 'un', cost_price: 15, sell_price: 34, origem: 'planilha' },
  { name: 'Silicone Neutro', category: 'Silicone', unit: 'un', cost_price: 59, sell_price: 112.5, origem: 'faixa' },
  { name: 'Silicone Estrutural', category: 'Silicone', unit: 'un', cost_price: 97.5, sell_price: 165, origem: 'faixa' },
  { name: 'Massa para Vidraceiro', category: 'Consumível', unit: 'kg', cost_price: 11.98, sell_price: 26, origem: 'planilha' },
  { name: 'Espuma Expansiva', category: 'Consumível', unit: 'un', cost_price: 14, sell_price: 32, origem: 'faixa' },
  { name: 'Parafuso de Fixação', category: 'Parafuso', unit: 'un', cost_price: 0.5, sell_price: 1.2, origem: 'mantido' },
  { name: 'Bucha Plástica', category: 'Bucha', unit: 'un', cost_price: 0.2, sell_price: 0.5, origem: 'mantido' },
  { name: 'Bucha Química', category: 'Bucha', unit: 'un', cost_price: 3, sell_price: 6.5, origem: 'mantido' },
  { name: 'Suporte Fixação Espelho', category: 'Suporte', unit: 'un', cost_price: 5, sell_price: 10, origem: 'mantido' },
  { name: 'Borda Biselada', category: 'Acabamento', unit: 'm', cost_price: 25, sell_price: 50, origem: 'mantido' },
];

// ── Mão de obra — planilha, seções 2 e 4 ────────────────────────────────────
export const MAO_DE_OBRA: PrecoMaoDeObra[] = [
  // "Só instalação de box (mão de obra) — serviço — R$ 300–600, alvo R$ 440"
  { name: 'Instalação de Box', charge_type: 'VALOR_FIXO', base_price: 440, origem: 'planilha' },
  { name: 'Instalação de Box Canto', charge_type: 'VALOR_FIXO', base_price: 380, origem: 'mantido' },
  // "Mão de obra montagem esquadria — m² — R$ 45"
  { name: 'Instalação de Janela', charge_type: 'POR_M2', base_price: 45, origem: 'planilha' },
  { name: 'Instalação de Porta', charge_type: 'VALOR_FIXO', base_price: 350, origem: 'mantido' },
  { name: 'Instalação de Espelho', charge_type: 'VALOR_FIXO', base_price: 80, origem: 'mantido' },
  { name: 'Instalação de Tampo', charge_type: 'VALOR_FIXO', base_price: 60, origem: 'mantido' },
  { name: 'Instalação de Sacada', charge_type: 'POR_M2', base_price: 110, origem: 'mantido' },
  { name: 'Instalação de Guarda-Corpo', charge_type: 'POR_METRO_LINEAR', base_price: 90, origem: 'mantido' },
  { name: 'Instalação de Fachada', charge_type: 'POR_M2', base_price: 150, origem: 'mantido' },
  { name: 'Instalação de Divisória', charge_type: 'POR_METRO_LINEAR', base_price: 80, origem: 'mantido' },
  { name: 'Instalação de Cobertura', charge_type: 'POR_M2', base_price: 180, origem: 'mantido' },
  // "Visita técnica com medição — visita — R$ 80–180, alvo R$ 120"
  { name: 'Visita Técnica (Medição)', charge_type: 'VALOR_FIXO', base_price: 120, origem: 'planilha' },
  { name: 'Deslocamento Adicional (>20km)', charge_type: 'POR_UNIDADE', base_price: 3.5, origem: 'mantido' },
];
