import { z } from 'zod';

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

/** Corpo do pedido público de exclusão de dados (etapa 4). */
export const pedidoPublicoSchema = z
  .object({
    nome: z.string().trim().min(1, { message: 'Informe o seu nome' }).max(120),
    telefone: textoOpcional(30),
    email: z
      .string()
      .trim()
      .max(255)
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(z.string().email({ message: 'E-mail inválido' }).optional()),
    mensagem: textoOpcional(1000),
  })
  .refine((d) => d.telefone || d.email, { message: 'Informe um telefone ou um e-mail' });

export type PedidoPublico = z.infer<typeof pedidoPublicoSchema>;

export const vincularClienteSchema = z.object({
  client_id: z.string().uuid({ message: 'Cliente inválido' }),
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ehUuid(valor: string): boolean {
  return UUID.test(valor);
}
