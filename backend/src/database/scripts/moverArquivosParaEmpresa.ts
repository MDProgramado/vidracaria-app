/**
 * Move os arquivos de antes da etapa 4 (`/uploads/<nome>`) para a pasta da
 * empresa de cada linha e troca o valor no banco (seção 7.5 do desenho).
 *
 * Uso (produção, depois do build), no container do backend, que é o único com
 * os volumes `uploads` e `privado`:
 *   docker compose exec backend node dist/database/scripts/moverArquivosParaEmpresa.js
 *   docker compose exec backend node dist/database/scripts/moverArquivosParaEmpresa.js --aplicar
 * Ele roda com o usuário do app: cada empresa é lida e gravada com a empresa
 * no contexto, então a trava não atrapalha.
 *
 * Regras:
 * - Sem `--aplicar`, só conta. Nada muda.
 * - Com `--aplicar`, copia o arquivo para `companies/<id>/legado/<uuid><ext>`
 *   e troca o valor da linha. O certificado fiscal vai para a pasta privada,
 *   com o valor `privado:...`. A origem só é apagada no fim, depois que todas
 *   as empresas deram certo, porque o mesmo arquivo pode estar em várias linhas.
 * - Arquivo que não existe é contado em `semArquivo`, e a linha fica como está.
 *   O mesmo vale para um caminho que já está em `companies/...`: esse não é
 *   arquivo de antes e não é copiado nem apagado.
 * - Valor `http...` (fora do disco) é contado em `foraDoDisco` e fica como está.
 * - Rodar de novo não move nada: as linhas já movidas não começam com `/uploads/`.
 * - Só para o disco. Se o S3 estiver configurado, o script para sem mexer em nada.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import db from '../../config/database';
import { env } from '../../config/env';
import { scoped } from '../../shared/companyScope';
import { paraCadaEmpresa } from '../../shared/jobsDaEmpresa';
import { PASTA_DOS_ARQUIVOS, PASTA_PRIVADA, PREFIXO_DA_URL, caminhoNoDisco } from '../../shared/storage';

export const COLUNAS_DE_ARQUIVO: ReadonlyArray<[tabela: string, coluna: string]> = [
  ['attachments', 'file_url'],
  ['measurement_photos', 'photo_url'],
  ['install_photos', 'photo_url'],
  ['install_signatures', 'signature_image'],
  ['payments', 'receipt_url'],
  ['reference_photos', 'photo_url'],
  ['budget_items', 'base_photo_url'],
  ['budget_items', 'generated_image_url'],
  ['company_settings', 'logo_url'],
  ['budgets', 'pdf_url'],
  ['fiscal_invoices', 'xml_url'],
  ['fiscal_invoices', 'danfe_url'],
  ['fiscal_config', 'certificado_digital_path'],
];

export type Conta = { movidos: number; semArquivo: number; foraDoDisco: number };
export type Relatorio = Record<string, Conta>;

const PREFIXO_ANTIGO = '/uploads/';

function extensao(nome: string): string {
  const ext = path.extname(nome).toLowerCase();
  return /^\.[a-z0-9]{1,8}$/.test(ext) ? ext : '';
}

function jaEstaNumaEmpresa(relativo: string): boolean {
  return relativo.replace(/\\/g, '/').split('/').filter(Boolean)[0] === 'companies';
}

async function ehArquivo(caminho: string): Promise<boolean> {
  try {
    return (await fs.promises.stat(caminho)).isFile();
  } catch {
    return false;
  }
}

/** Para onde vai o arquivo: caminho no disco e o valor novo da linha. */
function destinoNovo(companyId: string, tabela: string, ext: string): { caminho: string; valor: string } {
  if (tabela === 'fiscal_config') {
    const chave = `companies/${companyId}/certificados/certificado_${crypto.randomUUID()}${ext}`;
    return { caminho: caminhoNoDisco(PASTA_PRIVADA, chave)!, valor: `privado:${chave}` };
  }
  const chave = `companies/${companyId}/legado/${crypto.randomUUID()}${ext}`;
  return { caminho: caminhoNoDisco(PASTA_DOS_ARQUIVOS, chave)!, valor: `${PREFIXO_DA_URL}${chave}` };
}

/**
 * Copia a origem para a pasta da empresa e devolve o valor novo. Dentro da
 * empresa, o mesmo arquivo vira uma cópia só (`jaCopiados`).
 */
async function copiarUmaVez(
  jaCopiados: Map<string, string>,
  companyId: string,
  tabela: string,
  origem: string,
): Promise<string> {
  const ehCertificado = tabela === 'fiscal_config';
  const chaveDoCache = `${ehCertificado ? 'privado' : 'uploads'}:${origem}`;
  const jaFeito = jaCopiados.get(chaveDoCache);
  if (jaFeito) return jaFeito;
  const destino = destinoNovo(companyId, tabela, extensao(origem));
  await fs.promises.mkdir(path.dirname(destino.caminho), { recursive: true });
  await fs.promises.copyFile(origem, destino.caminho, fs.constants.COPYFILE_EXCL);
  if (ehCertificado) await fs.promises.chmod(destino.caminho, 0o600);
  jaCopiados.set(chaveDoCache, destino.valor);
  return destino.valor;
}

export async function moverArquivos(opcoes: { aplicar: boolean; empresas?: string[] }): Promise<Relatorio> {
  if (env.S3_ENDPOINT) {
    throw new Error('O S3 está configurado: este script só move arquivos do disco. Nada mudou.');
  }
  const relatorio: Relatorio = {};
  for (const [tabela, coluna] of COLUNAS_DE_ARQUIVO) {
    relatorio[`${tabela}.${coluna}`] = { movidos: 0, semArquivo: 0, foraDoDisco: 0 };
  }
  const origensParaApagar = new Set<string>();
  const falhas: string[] = [];

  await paraCadaEmpresa('mover arquivos', async (companyId) => {
    if (opcoes.empresas && !opcoes.empresas.includes(companyId)) return;
    try {
      const jaCopiados = new Map<string, string>();
      for (const [tabela, coluna] of COLUNAS_DE_ARQUIVO) {
        const conta = relatorio[`${tabela}.${coluna}`];
        const [{ n }] = await scoped(tabela).where(coluna, 'like', 'http%').count({ n: '*' });
        conta.foraDoDisco += Number(n);

        const linhas: Array<{ id: string; valor: string }> = await scoped(tabela)
          .where(coluna, 'like', `${PREFIXO_ANTIGO}%`)
          .select('id', `${coluna} as valor`);
        for (const linha of linhas) {
          const relativo = linha.valor.slice(PREFIXO_ANTIGO.length);
          // Arquivo já na pasta de uma empresa não é "de hoje": um campo de
          // texto livre de A apontando para B não copia nem apaga o arquivo de B.
          const origem = jaEstaNumaEmpresa(relativo) ? null : caminhoNoDisco(PASTA_DOS_ARQUIVOS, relativo);
          if (!origem || !(await ehArquivo(origem))) {
            conta.semArquivo += 1;
            continue;
          }
          conta.movidos += 1;
          if (!opcoes.aplicar) continue;

          const valorNovo = await copiarUmaVez(jaCopiados, companyId, tabela, origem);
          await scoped(tabela).where({ id: linha.id }).update({ [coluna]: valorNovo });
          origensParaApagar.add(origem);
        }
      }
    } catch (err) {
      falhas.push(companyId);
      throw err;
    }
  });

  if (falhas.length > 0) {
    // As cópias e as linhas já trocadas ficam; a origem também. Rodar de novo
    // termina o que faltou.
    throw new Error(`Falhou em ${falhas.length} empresa(s): ${falhas.join(', ')}. Veja o log e rode de novo.`);
  }
  for (const origem of origensParaApagar) {
    await fs.promises.unlink(origem);
  }
  return relatorio;
}

function imprimir(relatorio: Relatorio, aplicar: boolean): void {
  console.table(relatorio);
  console.log(aplicar ? 'arquivos movidos' : 'nada mudou (rode com --aplicar)');
}

if (require.main === module) {
  const aplicar = process.argv.includes('--aplicar');
  moverArquivos({ aplicar })
    .then((relatorio) => imprimir(relatorio, aplicar))
    .then(() => db.destroy())
    .catch(async (err) => {
      console.error(err instanceof Error ? err.message : err);
      await db.destroy();
      process.exitCode = 1;
    });
}
