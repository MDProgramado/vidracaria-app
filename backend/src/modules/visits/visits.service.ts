import db from '../../config/database';
import { scoped, withCompany } from '../../shared/companyScope';

import { conferirVinculo, conferirMembros } from '../../shared/vinculosDaEmpresa';
import { ScheduleVisitSchema, MeasureVisitSchema } from './visits.schema';

/** Usada pelo controller antes de salvar fotos: B não deixa arquivo no servidor. */
export const conferirOrcamentoDaEmpresa = (budgetId: string) => conferirVinculo(budgetId);

export const visitService = {
  async scheduleVisit(data: any) {
    const validated = ScheduleVisitSchema.parse(data);
    await conferirVinculo(validated.budget_id, validated.order_id);
    await conferirMembros(validated.team_member_ids ?? []);

    const [event] = await db('schedule_events').insert(withCompany({
      budget_id: validated.budget_id || null,
      order_id: validated.order_id || null,
      event_type: validated.event_type === 'VISITA_TECNICA' ? 'VISIT' : (validated.event_type === 'INSTALACAO' ? 'INSTALL' : validated.event_type),
      start_time: validated.start_time,
      end_time: validated.end_time,
      team_member_ids: validated.team_member_ids,
      address: validated.address,
      obs: validated.obs
    })).returning('*');
    
    return event;
  },

  async getVisitsByBudget(budgetId: string) {
    await conferirVinculo(budgetId);
    return await scoped('schedule_events').where('budget_id', budgetId).orderBy('start_time', 'asc');
  },

  async registerMeasurement(budgetId: string, data: any, photoUrls: string[]) {
    const validated = MeasureVisitSchema.parse(data);
    await conferirVinculo(budgetId);
    await conferirMembros([validated.measurer_id]);

    let variancePct = 0;
    let needsRecalculation = false;

    if (validated.original_width && validated.original_height) {
      const origArea = validated.original_width * validated.original_height;
      const realArea = validated.real_width * validated.real_height;
      
      if (origArea > 0) {
        variancePct = Math.abs((realArea - origArea) / origArea) * 100;
        if (variancePct > 5) {
          needsRecalculation = true;
        }
      }
    }

    const result = await db.transaction(async (trx) => {
      // Create measurement
      const [measurement] = await trx('measurements').insert(withCompany({
        budget_id: budgetId,
        measurer_id: validated.measurer_id,
        original_width: validated.original_width,
        original_height: validated.original_height,
        real_width: validated.real_width,
        real_height: validated.real_height,
        variance_pct: variancePct,
        obs: validated.obs
      })).returning('*');

      // Save photos
      if (photoUrls && photoUrls.length > 0) {
        const photoInserts = photoUrls.map(url => ({
          measurement_id: measurement.id,
          photo_url: url
        }));
        await trx('measurement_photos').insert(withCompany(photoInserts));
      }

      // Update Budget
      const budget = await scoped('budgets', trx).where('id', budgetId).first();
      let newObs = budget.obs || '';
      
      if (needsRecalculation) {
        const alertMsg = `\n[ALERTA DE MEDIÇÃO] Variação de ${variancePct.toFixed(2)}% entre o projeto e a realidade. As medidas foram: L:${validated.real_width} A:${validated.real_height}. Recálculo necessário.`;
        newObs = newObs + alertMsg;
      }

      await scoped('budgets', trx).where('id', budgetId).update({
        status: 'MEDICAO_REALIZADA',
        obs: newObs,
        updated_at: new Date()
      });

      return {
        measurement,
        needsRecalculation,
        variancePct
      };
    });

    return result;
  }
};
