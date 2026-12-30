/**
 * Etapa 2d3: o script de preços mexe só na empresa modelo, que guarda a
 * tabela inicial das vidraçarias novas (seção 7.1 do desenho). Tudo roda numa
 * transação desfeita no fim.
 */
import db from '../../../config/database';
import { aplicarTabela } from '../atualizarPrecos';
import { VIDROS } from '../../data/tabelaPrecosSalvador';
import { TEMPLATE_COMPANY_ID } from '../../../shared/companies';

class Desfazer extends Error {}

describe('script de preços', () => {
  it('o script de preços só mexe na empresa modelo', async () => {
    const v = VIDROS.find((x) => x.origem !== 'mantido')!;
    await db
      .transaction(async (trx) => {
        const [{ id: empresaB }] = await trx('companies').insert({ name: 'Empresa B dos preços' }).returning('id');
        const [{ id: vidroB }] = await trx('glass_prices')
          .insert({ company_id: empresaB, name: v.name, category: v.category, thickness_mm: v.thickness_mm, cost_price: 1, sell_price: 1.23 })
          .returning('id');
        // Sem o vidro da empresa modelo com esse nome, a busca sem filtro só acharia o de B.
        await trx('glass_prices')
          .where({ company_id: TEMPLATE_COMPANY_ID })
          .whereRaw('LOWER(name) = LOWER(?)', [v.name])
          .update({ name: `${v.name} (antigo)` });

        await aplicarTabela(trx);

        expect(Number((await trx('glass_prices').where('id', vidroB).first()).sell_price)).toBe(1.23);
        const daModelo = await trx('glass_prices').where({ company_id: TEMPLATE_COMPANY_ID, name: v.name }).first();
        expect(daModelo).toBeTruthy();
        expect(Number(daModelo.sell_price)).toBe(Number(v.sell_price));
        throw new Desfazer();
      })
      .catch((err) => {
        if (!(err instanceof Desfazer)) throw err;
      });
  });
});
