import { z } from 'zod';

export const CompleteInstallSchema = z.object({
  signed_by_name: z.string().optional(),
  refused: z.union([z.boolean(), z.string()]).transform(val => val === true || val === 'true'),
  refusal_reason: z.string().optional(),
  obs: z.string().optional()
}).refine(data => {
  if (!data.refused && (!data.signed_by_name || data.signed_by_name.trim().length === 0)) {
    return false;
  }
  return true;
}, {
  message: "O nome de quem assinou é obrigatório, exceto se houver recusa.",
  path: ["signed_by_name"]
});
