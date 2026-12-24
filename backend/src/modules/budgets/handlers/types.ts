export interface HandlerContext {
  parsed: any;
  /** Área total do orçamento (m² de uma peça x quantidade de peças). */
  m2: number;
  /** Perímetro total, 2 x (L + H) x peças (informativo). */
  linear: number;
  /** Largura (L) arredondada de UMA peça, em metros. */
  widthM: number;
  /** L + H arredondados de UMA peça, em metros (base do METRO_LINEAR). */
  sumSidesM: number;
  /** Número de folhas do produto (POR_FOLHA = folhas x valor). */
  folhas: number;
  /** Quantidade de peças iguais pedidas no texto (ex.: "2 janelas"). */
  pieces: number;
  text: string;
  sortOrder: number;
  /** Precos sugeridos pela IA, usados quando a tabela de precos do banco nao possui valor cadastrado. */
  suggestedPrices?: any;
  /** Perfil de preco configurado (ECONOMICO | PADRAO | PREMIUM). */
  priceProfile?: string;
}

export interface CalculatedBudgetItem {
  item_type: string;
  product_id: string;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  total_price: number;
  is_custom: boolean;
  sort_order: number;
  /** true quando o preco foi preenchido pela IA e ainda nao foi revisado. */
  ai_suggested?: boolean;
  confidence?: 'high' | 'medium' | 'low' | null;
  /** Coluna canonica de confianca da sugestao de IA. */
  ai_confidence?: 'high' | 'medium' | 'low' | null;
  /** ID do log de aprendizado da IA, para registrar feedback por item. */
  ai_log_id?: string | null;
}

export interface ItemHandler {
  process(item: any, context: HandlerContext): Promise<CalculatedBudgetItem | null>;
}
