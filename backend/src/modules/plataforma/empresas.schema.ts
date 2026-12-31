import { z } from 'zod';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ehUuid(valor: string): boolean {
  return UUID.test(valor);
}

export const bloquearSchema = z.object({
  motivo: z.string().trim().min(3, 'Escreva o motivo do bloqueio.').max(500),
});

const textoCurto = z.string().trim().min(2).max(120);

export const cadastroSchema = z.object({
  nome: textoCurto,
  cnpj: z
    .string()
    .optional()
    .transform((v) => v?.replace(/\D/g, '') || undefined)
    .refine((v) => v === undefined || v.length === 14, 'O CNPJ precisa ter 14 dígitos.'),
  dono: z.object({
    nome: textoCurto,
    email: z.string().trim().toLowerCase().pipe(z.string().email('E-mail inválido.').max(255)),
  }),
});

export type DadosDoCadastro = z.infer<typeof cadastroSchema>;
