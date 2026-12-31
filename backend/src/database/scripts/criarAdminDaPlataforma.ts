/**
 * Cria o admin da plataforma ou troca a senha dele (seção 7.6 do desenho).
 * Não há tela para isso.
 *
 * Na VPS, na pasta do projeto (o container `migrate` usa o superusuário do
 * banco; o usuário do app só lê esta tabela):
 *   docker compose --profile tools run --rm migrate node dist/database/scripts/criarAdminDaPlataforma.js --email <e-mail> --nome "<nome>"
 *
 * A senha é gerada aqui e aparece uma vez só, na tela. Ela não fica salva em
 * lugar nenhum. Rodar de novo com o mesmo e-mail gera outra senha.
 */
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import db from '../../config/database';

export async function criarOuTrocarAdmin(email: string, nome: string): Promise<{ criado: boolean; senha: string }> {
  const emailLimpo = email.trim().toLowerCase();
  const nomeLimpo = nome.trim();
  if (!emailLimpo.includes('@') || !nomeLimpo) {
    throw new Error('Informe --email e --nome.');
  }
  const senha = crypto.randomBytes(12).toString('base64url');
  const password_hash = await bcrypt.hash(senha, 12);

  const existente = await db('platform_admins').where({ email: emailLimpo }).first('id');
  if (existente) {
    await db('platform_admins').where({ id: existente.id }).update({ name: nomeLimpo, password_hash });
    return { criado: false, senha };
  }
  await db('platform_admins').insert({ name: nomeLimpo, email: emailLimpo, password_hash });
  return { criado: true, senha };
}

function argumento(nome: string): string {
  const i = process.argv.indexOf(nome);
  return i >= 0 ? process.argv[i + 1] ?? '' : '';
}

if (require.main === module) {
  criarOuTrocarAdmin(argumento('--email'), argumento('--nome'))
    .then(({ criado, senha }) => {
      console.log(criado ? 'Admin da plataforma criado.' : 'Senha do admin da plataforma trocada.');
      console.log(`Senha: ${senha}`);
      console.log('Guarde esta senha agora. Ela não aparece de novo.');
    })
    .then(() => db.destroy())
    .catch(async (err) => {
      console.error(err instanceof Error ? err.message : err);
      await db.destroy();
      process.exitCode = 1;
    });
}
