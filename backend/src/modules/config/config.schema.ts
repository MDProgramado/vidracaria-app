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

export const pixKeyTypeEnum = z.enum(['cpf', 'cnpj', 'email', 'telefone', 'aleatoria']);
export const bankAccountTypeEnum = z.enum(['corrente', 'poupanca']);
export const defaultPaymentMethodEnum = z.enum(['PIX', 'TRANSFERENCIA', 'BOLETO']);

export const companySettingsSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    cnpj: z.string().optional().nullable(),
    phone: z.string().optional().nullable(),
    email: z.string().email().optional().or(z.literal("")).nullable(),
    address: z.string().optional().nullable(),
    logo_url: z.string().optional().nullable(),
    pix_key: z.string().optional().nullable(),
    pix_key_type: pixKeyTypeEnum.optional().nullable().or(z.literal("")),
    bank_name: z.string().optional().nullable(),
    bank_agency: z.string().optional().nullable(),
    bank_account: z.string().optional().nullable(),
    bank_account_type: bankAccountTypeEnum.optional().nullable().or(z.literal("")),
    payment_instructions: z.string().optional().nullable(),
    default_payment_method: defaultPaymentMethodEnum.optional().nullable().or(z.literal("")),
    price_profile: z.string().optional().nullable(),
    instagram: z.string().optional().nullable(),
    owner_name: z.string().optional().nullable(),
    owner_role: z.string().optional().nullable(),
  }).superRefine((data, ctx) => {
    if (data.pix_key && data.pix_key.trim() !== '') {
      const rawDigits = data.pix_key.replace(/\D/g, '');
      const type = data.pix_key_type || 'cpf';

      if (type === 'cpf' && rawDigits.length !== 11) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Chave PIX do tipo CPF deve conter 11 dígitos',
          path: ['pix_key'],
        });
      } else if (type === 'cnpj' && rawDigits.length !== 14) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Chave PIX do tipo CNPJ deve conter 14 dígitos',
          path: ['pix_key'],
        });
      } else if (type === 'email' && !z.string().email().safeParse(data.pix_key).success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Chave PIX do tipo E-mail deve ser um endereço de e-mail válido',
          path: ['pix_key'],
        });
      } else if (type === 'telefone' && (rawDigits.length < 10 || rawDigits.length > 11)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Chave PIX do tipo Telefone deve conter 10 ou 11 dígitos com DDD',
          path: ['pix_key'],
        });
      }
    }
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
