/**
 * As vidraçarias no painel da plataforma (seção 7.6 do desenho).
 *
 * `companies` não tem trava. Os totais de cada empresa vêm de um
 * `runAsCompany` por empresa, com `scoped`: com a trava, o banco só mostra as
 * linhas daquela empresa; sem a trava (superusuário dos testes), o filtro do
 * código faz o mesmo.
 */
import db from '../../config/database';
import { runAsCompany } from '../../shared/companyContext';
import { scoped } from '../../shared/companyScope';
import { NotFoundError, ValidationError } from '../../shared/errors';
import { ehUuid } from './empresas.schema';

export type EmpresaDoPainel = {
  id: string;
  nome: string;
  cnpj: string | null;
  status: 'ATIVA' | 'BLOQUEADA';
  motivoDoBloqueio: string | null;
  usuarios: number;
  orcamentos: number;
  ordensDeServico: number;
  ultimoAcesso: string | null;
};

type LinhaDaEmpresa = {
  id: string;
  name: string;
  cnpj: string | null;
  status: 'ATIVA' | 'BLOQUEADA';
  blocked_reason: string | null;
  is_template: boolean;
};

const COLUNAS = ['id', 'name', 'cnpj', 'status', 'blocked_reason', 'is_template'];

export class EmpresaNaoEncontrada extends NotFoundError {
  constructor() {
    super('Empresa');
    this.message = 'Empresa não encontrada';
  }
}

async function contar(tabela: string): Promise<number> {
  const consulta = scoped(tabela).whereNull('deleted_at');
  // O usuário oculto de suporte não conta (seção 7.7).
  if (tabela === 'users') consulta.where({ is_platform_support: false });
  const [{ n }] = await consulta.count({ n: '*' });
  return Number(n);
}

async function comTotais(empresa: LinhaDaEmpresa): Promise<EmpresaDoPainel> {
  return runAsCompany(empresa.id, async () => {
    const [{ ultimo }] = await scoped('users').whereNull('deleted_at').where({ is_platform_support: false }).max({ ultimo: 'last_login_at' });
    return {
      id: empresa.id,
      nome: empresa.name,
      cnpj: empresa.cnpj,
      status: empresa.status,
      motivoDoBloqueio: empresa.blocked_reason,
      usuarios: await contar('users'),
      orcamentos: await contar('budgets'),
      ordensDeServico: await contar('work_orders'),
      ultimoAcesso: ultimo ? new Date(ultimo).toISOString() : null,
    };
  });
}

/** Sem a empresa modelo e sem as apagadas, em ordem de nome. */
export async function listarEmpresas(): Promise<EmpresaDoPainel[]> {
  const empresas: LinhaDaEmpresa[] = await db('companies')
    .where({ is_template: false })
    .whereNull('deleted_at')
    .orderBy('name')
    .select(COLUNAS);
  const lista: EmpresaDoPainel[] = [];
  for (const empresa of empresas) {
    lista.push(await comTotais(empresa));
  }
  return lista;
}

async function empresaParaMudar(id: string): Promise<LinhaDaEmpresa> {
  if (!ehUuid(id)) throw new EmpresaNaoEncontrada();
  const empresa: LinhaDaEmpresa | undefined = await db('companies').where({ id }).whereNull('deleted_at').first(COLUNAS);
  if (!empresa) throw new EmpresaNaoEncontrada();
  if (empresa.is_template) throw new ValidationError('A empresa modelo não pode ser bloqueada');
  return empresa;
}

export async function bloquear(id: string, motivo: string): Promise<EmpresaDoPainel> {
  await empresaParaMudar(id);
  const [empresa] = await db('companies')
    .where({ id })
    .update({ status: 'BLOQUEADA', blocked_reason: motivo, updated_at: db.fn.now() })
    .returning(COLUNAS);
  return comTotais(empresa);
}

export async function desbloquear(id: string): Promise<EmpresaDoPainel> {
  await empresaParaMudar(id);
  const [empresa] = await db('companies')
    .where({ id })
    .update({ status: 'ATIVA', blocked_reason: null, updated_at: db.fn.now() })
    .returning(COLUNAS);
  return comTotais(empresa);
}
