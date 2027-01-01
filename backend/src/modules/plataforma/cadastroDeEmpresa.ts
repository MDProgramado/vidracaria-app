/**
 * Cadastrar uma vidraçaria pelo painel (seção 7.6 do desenho).
 *
 * Numa transação só, já na empresa nova: a empresa, o `company_settings`, a
 * cópia da tabela inicial da empresa modelo e o ADMIN com senha temporária.
 * Os contadores não precisam de linha: `shared/contadores.ts` cria no primeiro
 * número. O usuário oculto de suporte fica para a etapa 6.
 *
 * A tabela inicial é lida antes, na empresa modelo (com a trava, uma
 * transação só enxerga uma empresa).
 */
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import type { Knex } from 'knex';
import db from '../../config/database';
import { TEMPLATE_COMPANY_ID } from '../../shared/companies';
import { currentCompanyId, runAsCompany } from '../../shared/companyContext';
import { scoped } from '../../shared/companyScope';
import { ConflictError } from '../../shared/errors';
import type { DadosDoCadastro } from './empresas.schema';
import { garantirUsuarioDeSuporte } from './usuarioDeSuporte';

type Linha = Record<string, unknown> & { id?: string };

export type TabelaInicial = {
  glass_prices: Linha[];
  accessories: Linha[];
  labor_prices: Linha[];
  product_templates: Linha[];
  template_items: Linha[];
  budget_examples: Linha[];
  system_parameters: Linha[];
};

const TABELAS = Object.keys({
  glass_prices: 0, accessories: 0, labor_prices: 0, product_templates: 0,
  template_items: 0, budget_examples: 0, system_parameters: 0,
} satisfies Record<keyof TabelaInicial, 0>) as (keyof TabelaInicial)[];

const EMAIL_EM_USO = 'Este e-mail já está em uso';

async function lerTabelaInicial(): Promise<TabelaInicial> {
  return runAsCompany(TEMPLATE_COMPANY_ID, async () => {
    const tabela = {} as TabelaInicial;
    for (const nome of TABELAS) {
      const consulta = scoped(nome).select('*');
      // system_parameters não tem exclusão lógica.
      if (nome !== 'system_parameters') consulta.whereNull('deleted_at');
      tabela[nome] = await consulta;
    }
    return tabela;
  });
}

/** A linha sem o que é da empresa modelo: id, datas e empresa. */
function semOrigem(linha: Linha): Linha {
  const { id: _id, company_id: _empresa, created_at: _criado, updated_at: _mudado, deleted_at: _apagado, ...resto } = linha;
  return resto;
}

/** Copia as linhas com ids novos e devolve o mapa id antigo → id novo. */
async function copiarComIdsNovos(
  trx: Knex.Transaction,
  tabela: string,
  linhas: Linha[],
  ajustar: (linha: Linha) => Linha | null = (l) => l,
): Promise<Map<string, string>> {
  const companyId = currentCompanyId();
  const mapa = new Map<string, string>();
  const novas: Linha[] = [];
  for (const linha of linhas) {
    const ajustada = ajustar(semOrigem(linha));
    if (!ajustada) continue;
    const id = crypto.randomUUID();
    mapa.set(String(linha.id), id);
    novas.push({ ...ajustada, id, company_id: companyId });
  }
  if (novas.length > 0) await trx(tabela).insert(novas);
  return mapa;
}

/** Uma referência pelo mapa. Nula continua nula; sem cópia, `undefined`. */
function trocar(valor: unknown, mapa: Map<string, string>): string | null | undefined {
  if (valor === null || valor === undefined) return null;
  return mapa.get(String(valor));
}

async function copiarTabelaInicial(trx: Knex.Transaction, origem: TabelaInicial): Promise<void> {
  const vidros = await copiarComIdsNovos(trx, 'glass_prices', origem.glass_prices);
  const acessorios = await copiarComIdsNovos(trx, 'accessories', origem.accessories);
  const servicos = await copiarComIdsNovos(trx, 'labor_prices', origem.labor_prices);
  const produtos: Record<string, Map<string, string>> = { VIDRO: vidros, ACESSORIO: acessorios, MAO_DE_OBRA: servicos };

  const modelos = await copiarComIdsNovos(trx, 'product_templates', origem.product_templates, (l) => ({
    ...l,
    default_glass_id: trocar(l.default_glass_id, vidros) ?? null,
  }));

  await copiarComIdsNovos(trx, 'template_items', origem.template_items, (l) => {
    const modelo = trocar(l.template_id, modelos);
    const produto = trocar(l.product_id, produtos[String(l.item_type)] ?? new Map());
    // Item cujo modelo ou produto não veio (apagado na modelo) fica de fora.
    if (!modelo || produto === undefined) return null;
    return { ...l, template_id: modelo, product_id: produto };
  });

  await copiarComIdsNovos(trx, 'budget_examples', origem.budget_examples, (l) => {
    const modelo = trocar(l.template_id, modelos);
    if (modelo === undefined) return null;
    return { ...l, template_id: modelo, default_glass_id: trocar(l.default_glass_id, vidros) ?? null };
  });

  const parametros = origem.system_parameters.map((l) => ({
    ...semOrigem(l),
    // jsonb: sem o stringify, um array viraria array do Postgres.
    value: JSON.stringify(l.value),
    company_id: currentCompanyId(),
  }));
  if (parametros.length > 0) await trx('system_parameters').insert(parametros);
}

/** Exportado num objeto para o teste de falha no meio conseguir trocar a cópia. */
export const tabelaInicial = { ler: lerTabelaInicial, copiar: copiarTabelaInicial };

async function emailEmUso(email: string): Promise<boolean> {
  const { rows } = await db.raw('SELECT app_email_em_uso(?, NULL::uuid) AS usado', [email]);
  return Boolean(rows[0]?.usado);
}

function ehEmailRepetido(erro: unknown): boolean {
  const e = erro as { code?: string; constraint?: string };
  return e?.code === '23505' && e.constraint === 'users_email_unique';
}

export async function cadastrarEmpresa(
  dados: DadosDoCadastro,
): Promise<{ empresa: { id: string; nome: string }; admin: { email: string; senhaTemporaria: string } }> {
  if (await emailEmUso(dados.dono.email)) throw new ConflictError(EMAIL_EM_USO);
  if (dados.cnpj) {
    const repetida = await db('companies').where({ cnpj: dados.cnpj }).whereNull('deleted_at').first('id');
    if (repetida) throw new ConflictError('Já existe uma vidraçaria com este CNPJ');
  }

  const origem = await tabelaInicial.ler();
  const senhaTemporaria = crypto.randomBytes(9).toString('base64url');
  const password_hash = await bcrypt.hash(senhaTemporaria, 12);
  const id = crypto.randomUUID();
  const cnpj = dados.cnpj ?? null;

  try {
    await runAsCompany(id, () =>
      db.transaction(async (trx) => {
        await trx('companies').insert({ id, name: dados.nome, cnpj });
        await trx('company_settings').insert({ company_id: id, name: dados.nome, cnpj, owner_name: dados.dono.nome });
        await tabelaInicial.copiar(trx, origem);
        await garantirUsuarioDeSuporte(trx, id);
        await trx('users').insert({
          company_id: id,
          name: dados.dono.nome,
          email: dados.dono.email,
          password_hash,
          role: 'ADMIN',
          must_change_password: true,
        });
      }),
    );
  } catch (erro) {
    // Dois cadastros ao mesmo tempo com o mesmo e-mail: o segundo cai aqui.
    if (ehEmailRepetido(erro)) throw new ConflictError(EMAIL_EM_USO);
    throw erro;
  }

  return { empresa: { id, nome: dados.nome }, admin: { email: dados.dono.email, senhaTemporaria } };
}
