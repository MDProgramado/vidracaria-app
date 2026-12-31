import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email({ message: 'E-mail inválido' }),
  password: z.string().min(6, { message: 'A senha deve ter pelo menos 6 caracteres' })
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string({ required_error: 'Refresh token é obrigatório' })
});

export const trocarSenhaSchema = z
  .object({
    senhaAtual: z.string({ required_error: 'Digite a senha atual' }).min(1, { message: 'Digite a senha atual' }),
    senhaNova: z
      .string({ required_error: 'Digite a senha nova' })
      .min(8, { message: 'A senha nova precisa ter pelo menos 8 caracteres' })
      .max(72, { message: 'A senha nova pode ter no máximo 72 caracteres' }),
  })
  .refine((dados) => dados.senhaNova !== dados.senhaAtual, {
    message: 'A senha nova precisa ser diferente da atual',
    path: ['senhaNova'],
  });

export type TrocarSenhaInput = z.infer<typeof trocarSenhaSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
