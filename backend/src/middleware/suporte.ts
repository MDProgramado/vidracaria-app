/**
 * O token de suporte (seção 7.7 do desenho) só vale enquanto o acesso dele
 * estiver aberto: sem `ended_at` e antes de `expires_at`. Assim, "Sair do
 * suporte" encerra o token na hora, mesmo com o JWT ainda dentro da validade.
 */
import db from '../config/database';
import { runAsCompany } from '../shared/companyContext';
import { scoped } from '../shared/companyScope';

export async function acessoDeSuporteAberto(companyId: string, acessoId: string): Promise<boolean> {
  return runAsCompany(companyId, async () => {
    const linha = await scoped('platform_access_logs')
      .where({ id: acessoId })
      .whereNull('ended_at')
      .where('expires_at', '>', db.fn.now())
      .first('id');
    return Boolean(linha);
  });
}
