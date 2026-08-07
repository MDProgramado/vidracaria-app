import { z } from 'zod';

export const CreateOrderSchema = z.object({
  budget_id: z.string().uuid("ID de orçamento inválido")
});

export const UpdateOrderStatusSchema = z.object({
  status: z.enum([
    'AGUARDANDO_COMPRA', 
    'MATERIAIS_COMPRADOS', 
    'EM_CORTE_MONTAGEM',
    'PRONTO_PARA_INSTALACAO', 
    'EM_INSTALACAO',
    'CONCLUIDO_AGUARDANDO_PAGAMENTO', 
    'FINALIZADO'
  ])
});

export const AddPurchaseItemSchema = z.object({
  product_type: z.string().min(1),
  product_name: z.string().min(1),
  quantity: z.number().positive(),
  unit: z.string().min(1),
  is_glass: z.boolean().default(false),
  glass_thickness: z.number().optional(),
  glass_category: z.string().optional()
});
