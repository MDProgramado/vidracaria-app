/**
 * Etapa 4: o script move os arquivos de hoje (`/uploads/<nome>`) para a pasta
 * da empresa de cada linha e troca a URL no banco (seção 7.5 do desenho).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { scoped, withCompany } from '../../shared/companyScope';
import { runAsCompany } from '../../shared/companyContext';
import { PASTA_DOS_ARQUIVOS, PASTA_PRIVADA } from '../../shared/storage';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../../__tests__/helpers/empresaDeTeste';
import { carregarComoUsuarioDoApp } from '../../__tests__/helpers/appComoUsuarioDoApp';
import { COLUNAS_DE_ARQUIVO, moverArquivos } from '../scripts/moverArquivosParaEmpresa';

type Empresa = { companyId: string; userId: string; token: string };

const CONTEUDO = Buffer.from('conteudo do anexo de teste');

function nomeNovo(ext: string): string {
  return `mover-teste-${crypto.randomUUID()}${ext}`;
}

describe('mover os arquivos de hoje para a pasta da empresa (etapa 4)', () => {
  let A: Empresa;
  let nomeDoAnexo: string;
  let idDoAnexo: string;
  const criados: string[] = [];

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Mover A');
    nomeDoAnexo = nomeNovo('.txt');
    await fs.promises.mkdir(PASTA_DOS_ARQUIVOS, { recursive: true });
    await fs.promises.writeFile(path.join(PASTA_DOS_ARQUIVOS, nomeDoAnexo), CONTEUDO);
    criados.push(nomeDoAnexo);
    const [linha] = await runAsCompany(A.companyId, () =>
      scoped('attachments').insert(withCompany({ file_url: `/uploads/${nomeDoAnexo}`, file_type: 'text/plain' })).returning('id'),
    );
    idDoAnexo = linha.id;
  });

  afterAll(async () => {
    for (const nome of criados) {
      await fs.promises.rm(path.join(PASTA_DOS_ARQUIVOS, nome), { force: true });
    }
    for (const pasta of [PASTA_DOS_ARQUIVOS, PASTA_PRIVADA]) {
      await fs.promises.rm(path.join(pasta, 'companies', A.companyId), { recursive: true, force: true });
    }
    await apagarEmpresaDeTeste(A.companyId);
  });

  const urlDoAnexo = async (): Promise<string> =>
    runAsCompany(A.companyId, async () => (await scoped('attachments').where({ id: idDoAnexo }).first()).file_url);

  it('sem --aplicar só conta', async () => {
    const relatorio = await moverArquivos({ aplicar: false, empresas: [A.companyId] });
    expect(relatorio['attachments.file_url']).toEqual({ movidos: 1, semArquivo: 0, foraDoDisco: 0 });
    expect(await urlDoAnexo()).toBe(`/uploads/${nomeDoAnexo}`);
    expect(fs.existsSync(path.join(PASTA_DOS_ARQUIVOS, nomeDoAnexo))).toBe(true);
    expect(fs.existsSync(path.join(PASTA_DOS_ARQUIVOS, 'companies', A.companyId, 'legado'))).toBe(false);
  });

  it('com --aplicar move e troca a URL', async () => {
    const relatorio = await moverArquivos({ aplicar: true, empresas: [A.companyId] });
    expect(relatorio['attachments.file_url'].movidos).toBe(1);

    const url = await urlDoAnexo();
    expect(url).toMatch(new RegExp(`^/api/arquivos/companies/${A.companyId}/legado/[0-9a-f-]{36}\\.txt$`));
    const novo = path.join(PASTA_DOS_ARQUIVOS, url.slice('/api/arquivos/'.length));
    expect(await fs.promises.readFile(novo)).toEqual(CONTEUDO);
    expect(fs.existsSync(path.join(PASTA_DOS_ARQUIVOS, nomeDoAnexo))).toBe(false);

    const resposta = await request(app).get(url).set('Authorization', `Bearer ${A.token}`);
    expect(resposta.status).toBe(200);
  });

  it('rodar de novo não move nada', async () => {
    const relatorio = await moverArquivos({ aplicar: true, empresas: [A.companyId] });
    for (const [coluna, conta] of Object.entries(relatorio)) {
      expect([coluna, conta]).toEqual([coluna, { movidos: 0, semArquivo: 0, foraDoDisco: 0 }]);
    }
  });

  it('arquivo faltando é contado e a URL fica', async () => {
    const valor = `/uploads/${nomeNovo('.png')}`;
    const [linha] = await runAsCompany(A.companyId, () =>
      scoped('reference_photos').insert(withCompany({ photo_url: valor })).returning('id'),
    );
    try {
      const relatorio = await moverArquivos({ aplicar: true, empresas: [A.companyId] });
      expect(relatorio['reference_photos.photo_url']).toEqual({ movidos: 0, semArquivo: 1, foraDoDisco: 0 });
      const depois = await runAsCompany(A.companyId, () => scoped('reference_photos').where({ id: linha.id }).first());
      expect(depois.photo_url).toBe(valor);
    } finally {
      await runAsCompany(A.companyId, () => scoped('reference_photos').where({ id: linha.id }).delete());
    }
  });

  it('o mesmo arquivo em duas linhas da empresa vai para as duas', async () => {
    const nome = nomeNovo('.png');
    await fs.promises.writeFile(path.join(PASTA_DOS_ARQUIVOS, nome), CONTEUDO);
    criados.push(nome);
    const ids = await runAsCompany(A.companyId, () =>
      scoped('reference_photos')
        .insert(withCompany([{ photo_url: `/uploads/${nome}` }, { photo_url: `/uploads/${nome}` }]))
        .returning('id'),
    );
    try {
      const relatorio = await moverArquivos({ aplicar: true, empresas: [A.companyId] });
      expect(relatorio['reference_photos.photo_url']).toEqual({ movidos: 2, semArquivo: 0, foraDoDisco: 0 });
      const linhas = await runAsCompany(A.companyId, () =>
        scoped('reference_photos').whereIn('id', ids.map((l: { id: string }) => l.id)),
      );
      for (const l of linhas) {
        const novo = path.join(PASTA_DOS_ARQUIVOS, l.photo_url.slice('/api/arquivos/'.length));
        expect(await fs.promises.readFile(novo)).toEqual(CONTEUDO);
      }
    } finally {
      await runAsCompany(A.companyId, () =>
        scoped('reference_photos').whereIn('id', ids.map((l: { id: string }) => l.id)).delete(),
      );
    }
  });

  it('endereço de fora do disco é contado e fica como está', async () => {
    const valor = 'https://exemplo.com.br/logo.png';
    const [linha] = await runAsCompany(A.companyId, () =>
      scoped('reference_photos').insert(withCompany({ photo_url: valor })).returning('id'),
    );
    try {
      const relatorio = await moverArquivos({ aplicar: true, empresas: [A.companyId] });
      expect(relatorio['reference_photos.photo_url']).toEqual({ movidos: 0, semArquivo: 0, foraDoDisco: 1 });
    } finally {
      await runAsCompany(A.companyId, () => scoped('reference_photos').where({ id: linha.id }).delete());
    }
  });

  it('certificado vai para a pasta privada', async () => {
    const nome = nomeNovo('.pfx');
    await fs.promises.writeFile(path.join(PASTA_DOS_ARQUIVOS, nome), CONTEUDO);
    criados.push(nome);
    await runAsCompany(A.companyId, async () => {
      const existe = await scoped('fiscal_config').first();
      if (existe) await scoped('fiscal_config').where({ id: existe.id }).update({ certificado_digital_path: `/uploads/${nome}` });
      else await scoped('fiscal_config').insert(withCompany({ certificado_digital_path: `/uploads/${nome}` }));
    });

    const relatorio = await moverArquivos({ aplicar: true, empresas: [A.companyId] });
    expect(relatorio['fiscal_config.certificado_digital_path'].movidos).toBe(1);

    const valor: string = await runAsCompany(A.companyId, async () => (await scoped('fiscal_config').first()).certificado_digital_path);
    expect(valor).toMatch(new RegExp(`^privado:companies/${A.companyId}/certificados/certificado_[0-9a-f-]{36}\\.pfx$`));
    const destino = path.join(PASTA_PRIVADA, valor.slice('privado:'.length));
    expect(await fs.promises.readFile(destino)).toEqual(CONTEUDO);
    expect(fs.existsSync(path.join(PASTA_DOS_ARQUIVOS, nome))).toBe(false);
  });

  it('com a trava ligada, como o usuário do app, também move', async () => {
    const nome = nomeNovo('.txt');
    await fs.promises.writeFile(path.join(PASTA_DOS_ARQUIVOS, nome), CONTEUDO);
    criados.push(nome);
    const [linha] = await runAsCompany(A.companyId, () =>
      scoped('attachments').insert(withCompany({ file_url: `/uploads/${nome}`, file_type: 'text/plain' })).returning('id'),
    );
    const carregado = await carregarComoUsuarioDoApp(
      () => require('../scripts/moverArquivosParaEmpresa') as typeof import('../scripts/moverArquivosParaEmpresa'),
    );
    try {
      const relatorio = await carregado.modulo.moverArquivos({ aplicar: true, empresas: [A.companyId] });
      expect(relatorio['attachments.file_url'].movidos).toBe(1);
    } finally {
      await carregado.fechar();
    }
    const depois = await db('attachments').where({ id: linha.id }).first();
    expect(depois.file_url).toMatch(new RegExp(`^/api/arquivos/companies/${A.companyId}/legado/`));
    expect(fs.existsSync(path.join(PASTA_DOS_ARQUIVOS, nome))).toBe(false);
  });

  it('arquivo que já está na pasta de uma empresa não é movido nem apagado', async () => {
    // Um campo de texto livre de A apontando para um arquivo de B não pode
    // copiar o arquivo de B para A nem apagar o original de B.
    const B = await criarEmpresaDeTeste('Mover B');
    try {
      const relativo = `companies/${B.companyId}/anexos/${crypto.randomUUID()}.txt`;
      const deB = path.join(PASTA_DOS_ARQUIVOS, relativo);
      await fs.promises.mkdir(path.dirname(deB), { recursive: true });
      await fs.promises.writeFile(deB, CONTEUDO);
      const valor = `/uploads/${relativo}`;
      const [linha] = await runAsCompany(A.companyId, () =>
        scoped('reference_photos').insert(withCompany({ photo_url: valor })).returning('id'),
      );
      try {
        const relatorio = await moverArquivos({ aplicar: true, empresas: [A.companyId] });
        expect(relatorio['reference_photos.photo_url']).toEqual({ movidos: 0, semArquivo: 1, foraDoDisco: 0 });
        expect(fs.existsSync(deB)).toBe(true);
        const depois = await runAsCompany(A.companyId, () => scoped('reference_photos').where({ id: linha.id }).first());
        expect(depois.photo_url).toBe(valor);
      } finally {
        await runAsCompany(A.companyId, () => scoped('reference_photos').where({ id: linha.id }).delete());
      }
    } finally {
      await fs.promises.rm(path.join(PASTA_DOS_ARQUIVOS, 'companies', B.companyId), { recursive: true, force: true });
      await apagarEmpresaDeTeste(B.companyId);
    }
  });

  it('a lista cobre toda coluna de arquivo', async () => {
    // Colunas com esses nomes que não guardam arquivo: nenhuma hoje. Se uma
    // aparecer, anote aqui com o motivo.
    const NAO_SAO_ARQUIVO: string[] = [];
    const linhas: Array<{ table_name: string; column_name: string }> = await db('information_schema.columns')
      .where({ table_schema: 'public' })
      .andWhere((q) =>
        q
          .where('column_name', 'like', '%url')
          .orWhere('column_name', 'like', '%\\_path')
          .orWhereIn('column_name', ['photo_url', 'signature_image']),
      )
      .select('table_name', 'column_name');
    const noBanco = linhas
      .map((l) => `${l.table_name}.${l.column_name}`)
      .filter((c) => !NAO_SAO_ARQUIVO.includes(c))
      .sort();
    const naLista = COLUNAS_DE_ARQUIVO.map(([t, c]) => `${t}.${c}`).sort();
    expect(noBanco).toEqual(naLista);
  });
});
