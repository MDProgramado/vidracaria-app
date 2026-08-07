import { z } from 'zod';

export const RegisterPaymentSchema = z.object({
  order_id: z.string().uuid("ID de OS inválido").optional(),
  budget_id: z.string().uuid("ID de Orçamento inválido").optional(),
  amount: z.number().positive("O valor deve ser maior que zero"),
  payment_type: z.enum(['ENTRADA', 'SALDO', 'A_VISTA']),
  method: z.enum(['PIX', 'DINHEIRO', 'CARTAO_CREDITO', 'CARTAO_DEBITO', 'TRANSFERENCIA', 'BOLETO']),
  paid_at: z.string().datetime().optional(),
  receipt_url: z.string().optional()
}).refine(data => data.order_id || data.budget_id, {
  message: "É obrigatório informar order_id ou budget_id",
  path: ["order_id"]
});
