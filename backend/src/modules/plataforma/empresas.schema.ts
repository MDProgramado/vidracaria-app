import { z } from 'zod';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ehUuid(valor: string): boolean {
  return UUID.test(valor);
}

export const bloquearSchema = z.object({
  motivo: z.string().trim().min(3, 'Escreva o motivo do bloqueio.').max(500),
});
