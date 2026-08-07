import { z } from "zod";

export const chargeTypeEnum = z.enum(['POR_M2', 'POR_UNIDADE', 'VALOR_FIXO', 'POR_METRO_LINEAR']);
export const quantityCalcTypeEnum = z.enum(['FIXO', 'METRO_LINEAR', 'METRO_QUADRADO', 'POR_FOLHA']);
export const budgetItemTypeEnum = z.enum(['VIDRO', 'ACESSORIO', 'MAO_DE_OBRA']);

export const glassPriceSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    category: z.string().min(2),
    thickness_mm: z.number().int().positive(),
    cost_price: z.number().nonnegative(),
    sell_price: z.number().nonnegative(),
  })
});

export const accessorySchema = z.object({
  body: z.object({
    name: z.string().min(2),
    category: z.string().min(2),
    unit: z.string().min(1),
    cost_price: z.number().nonnegative(),
    sell_price: z.number().nonnegative(),
  })
});

export const laborPriceSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    charge_type: chargeTypeEnum,
    base_price: z.number().nonnegative(),
  })
});

export const templateItemSchema = z.object({
  item_type: budgetItemTypeEnum,
  product_id: z.string().uuid().optional().nullable(),
  quantity_type: quantityCalcTypeEnum,
  quantity_value: z.number().positive(),
  is_required: z.boolean().default(true),
  sort_order: z.number().int().default(0),
});

export const productTemplateSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    category: z.string().min(2),
    default_glass_id: z.string().uuid().optional().nullable(),
    glass_editable: z.boolean().default(true),
    is_active: z.boolean().default(true),
    items: z.array(templateItemSchema).optional(),
  })
});

export const companySettingsSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    cnpj: z.string().optional(),
    phone: z.string().optional(),
    email: z.string().email().optional().or(z.literal("")),
    address: z.string().optional(),
    logo_url: z.string().optional(),
  })
});

export const systemParametersSchema = z.object({
  body: z.record(z.any())
});

export type GlassPriceDTO = z.infer<typeof glassPriceSchema>["body"];
export type AccessoryDTO = z.infer<typeof accessorySchema>["body"];
export type LaborPriceDTO = z.infer<typeof laborPriceSchema>["body"];
export type ProductTemplateDTO = z.infer<typeof productTemplateSchema>["body"];
export type CompanySettingsDTO = z.infer<typeof companySettingsSchema>["body"];
