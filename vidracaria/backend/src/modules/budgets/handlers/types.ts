export interface HandlerContext {
  parsed: any;
  m2: number;
  linear: number;
  text: string;
  sortOrder: number;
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
}

export interface ItemHandler {
  process(item: any, context: HandlerContext): Promise<CalculatedBudgetItem | null>;
}
