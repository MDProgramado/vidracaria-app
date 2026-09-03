export interface HandlerContext {
  parsed: any;
  m2: number;
  linear: number;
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
