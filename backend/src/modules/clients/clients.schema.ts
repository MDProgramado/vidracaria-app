import { z } from "zod";
import { isValidCPFOrCNPJ, isValidEmail, isValidPhone, sanitizePhone } from "../../shared/validators";

export const clientTypeEnum = z.enum(["PF", "PJ"]);

export const createClientSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
    phone: z.string()
      .transform(sanitizePhone)
      .refine(isValidPhone, "Telefone deve ter 10 ou 11 dígitos"),
    type: clientTypeEnum.optional().default("PF"),
    cpf_cnpj: z.string()
      .optional()
      .refine((v) => !v || isValidCPFOrCNPJ(v), "CPF ou CNPJ inválido"),
    email: z.string()
      .optional()
      .or(z.literal(""))
      .refine((v) => !v || isValidEmail(v), "E-mail inválido"),
    billing_cep: z.string().optional(),
    billing_street: z.string().optional(),
    billing_number: z.string().optional(),
    billing_complement: z.string().optional(),
    billing_neighborhood: z.string().optional(),
    billing_city: z.string().optional(),
    billing_state: z.string().optional(),
    privacy_accepted: z.literal(true, {
      errorMap: () => ({ message: "O consentimento da Política de Privacidade é obrigatório" })
    }),
  }).refine((data) => {
    // Se for PJ, cpf_cnpj é obrigatório
    if (data.type === "PJ" && !data.cpf_cnpj) {
      return false;
    }
    return true;
  }, {
    message: "CNPJ é obrigatório para Pessoa Jurídica",
    path: ["cpf_cnpj"]
  }),
});

export const updateClientSchema = z.object({
  body: z.object({
    name: z.string().min(2).optional(),
    phone: z.string()
      .optional()
      .transform((v) => (v ? sanitizePhone(v) : v))
      .refine((v) => !v || isValidPhone(v), "Telefone deve ter 10 ou 11 dígitos"),
    type: clientTypeEnum.optional(),
    cpf_cnpj: z.string()
      .optional()
      .refine((v) => !v || isValidCPFOrCNPJ(v), "CPF ou CNPJ inválido"),
    email: z.string()
      .optional()
      .or(z.literal(""))
      .refine((v) => !v || isValidEmail(v), "E-mail inválido"),
    billing_cep: z.string().optional(),
    billing_street: z.string().optional(),
    billing_number: z.string().optional(),
    billing_complement: z.string().optional(),
    billing_neighborhood: z.string().optional(),
    billing_city: z.string().optional(),
    billing_state: z.string().optional(),
  })
});

// Worksites Schema
export const createWorksiteSchema = z.object({
  body: z.object({
    nickname: z.string().min(2),
    cep: z.string().optional(),
    street: z.string().optional(),
    number: z.string().optional(),
    complement: z.string().optional(),
    neighborhood: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    contact_name: z.string().optional(),
    contact_phone: z.string().optional(),
  })
});

// Contacts Schema
export const createContactSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    role: z.string().optional(),
    phone: z.string().optional(),
    email: z.string().optional().or(z.literal("")).refine((v) => !v || isValidEmail(v), "E-mail inválido"),
    is_decision_maker: z.boolean().optional().default(false),
    is_technical: z.boolean().optional().default(false),
  })
});

export type CreateClientDTO = z.infer<typeof createClientSchema>["body"];
export type UpdateClientDTO = z.infer<typeof updateClientSchema>["body"];
export type CreateWorksiteDTO = z.infer<typeof createWorksiteSchema>["body"];
export type CreateContactDTO = z.infer<typeof createContactSchema>["body"];
