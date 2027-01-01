/**
 * Checagem da subida do servidor: avisa no log se algum ADMIN ainda usa a senha
 * padrão "admin123". Roda empresa por empresa, porque com a trava do banco a
 * tabela users só mostra a empresa do contexto. O aviso leva o id da empresa,
 * não o e-mail.
 */
import bcrypt from 'bcrypt';
import { env } from '../config/env';
import { scoped } from './companyScope';
import { logger } from './logger';
import { paraCadaEmpresa } from './jobsDaEmpresa';

const SENHA_PADRAO = 'admin123';

export async function avisarSenhaFracaDoAdmin(): Promise<number> {
  let empresasComSenhaFraca = 0;
  await paraCadaEmpresa('SenhaFracaDoAdmin', async (companyId) => {
    const admins: Array<{ password_hash: string | null }> = await scoped('users')
      .where({ role: 'ADMIN', is_platform_support: false })
      .whereNull('deleted_at')
      .select('password_hash');
    for (const admin of admins) {
      if (admin.password_hash && (await bcrypt.compare(SENHA_PADRAO, admin.password_hash))) {
        empresasComSenhaFraca++;
        if (env.NODE_ENV === 'production') {
          logger.warn(`⚠️ ALERTA CRÍTICO: Usuário ADMIN está usando a senha padrão "admin123". TROQUE IMEDIATAMENTE. (empresa ${companyId})`);
        } else {
          logger.warn(`Atenção: Usuário ADMIN está usando a senha padrão "admin123". (empresa ${companyId})`);
        }
        return;
      }
    }
  });
  return empresasComSenhaFraca;
}
