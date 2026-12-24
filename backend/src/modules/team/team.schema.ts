import { z } from 'zod';

export const CreateTeamMemberSchema = z.object({
  name: z.string().min(1, "O nome é obrigatório"),
  phone: z.string().optional(),
  role: z.enum(['VIDRACEIRO', 'INSTALADOR', 'MEDIDOR', 'AUXILIAR', 'ADMINISTRATIVO']),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida").default("#3B82F6"),
  is_active: z.boolean().default(true)
});

export const UpdateTeamMemberSchema = CreateTeamMemberSchema.partial();
