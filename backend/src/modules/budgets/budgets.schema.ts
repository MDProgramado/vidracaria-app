import { z } from "zod";

export const parseBudgetSchema = z.object({
  body: z.object({
    client_id: z.string().uuid(),
    text: z.string().min(3, "Texto muito curto"),
    template_id: z.string().uuid().optional().nullable(),
    example_id: z.string().uuid().optional().nullable(),
  })
});

export const updateBudgetSchema = z.object({
  body: z.object({
    discount_type: z.enum(["PERCENT", "FIXED"]).optional().nullable(),
    discount_value: z.number().min(0).optional().nullable(),
    obs: z.string().optional().nullable(),
    items: z.array(
      z.object({
        id: z.string().uuid().optional(),
        item_type: z.enum(["VIDRO", "ACESSORIO", "MAO_DE_OBRA"]),
        product_id: z.string().uuid().optional().nullable(),
        description: z.string(),
        quantity: z.number().min(0),
        unit: z.string(),
        unit_price: z.number().min(0),
        is_custom: z.boolean().default(false)
      })
    ).optional()
  })
});

export const updateBudgetStatusSchema = z.object({
  body: z.object({
    status: z.enum([
      'EM_ELABORACAO', 'ENVIADO_AGUARDANDO_APROVACAO', 'RECUSADO',
      'EXPIRADO', 'INCOMPLETO', 'AGUARDANDO_MEDICAO',
      'MEDICAO_REALIZADA', 'APROVADO_OS_GERADA'
    ])
  })
});

export type ParseBudgetDTO = z.infer<typeof parseBudgetSchema>["body"];
export type UpdateBudgetDTO = z.infer<typeof updateBudgetSchema>["body"];
export type UpdateBudgetStatusDTO = z.infer<typeof updateBudgetStatusSchema>["body"];
