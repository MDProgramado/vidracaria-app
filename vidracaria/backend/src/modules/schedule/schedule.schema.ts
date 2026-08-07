import { z } from 'zod';

const BaseScheduleEventSchema = z.object({
  budget_id: z.string().uuid("ID de orçamento inválido").optional(),
  order_id: z.string().uuid("ID de OS inválido").optional(),
  event_type: z.enum(['VISIT', 'INSTALL']),
  start_time: z.string().datetime(),
  end_time: z.string().datetime(),
  team_member_ids: z.array(z.string().uuid("ID de membro da equipe inválido")).default([]),
  address: z.string().max(500).optional(),
  obs: z.string().optional()
});

export const CreateScheduleEventSchema = BaseScheduleEventSchema.refine(data => data.budget_id || data.order_id, {
  message: "É obrigatório vincular o evento a um orçamento (Visita) ou ordem de serviço (Instalação)",
  path: ["budget_id"]
}).refine(data => {
  if (data.event_type === 'VISIT' && !data.budget_id) return false;
  if (data.event_type === 'INSTALL' && !data.order_id) return false;
  return true;
}, {
  message: "Visitas exigem um Orçamento. Instalações exigem uma Ordem de Serviço.",
  path: ["event_type"]
});

export const UpdateScheduleEventSchema = BaseScheduleEventSchema.partial();

export const MoveScheduleEventSchema = z.object({
  start_time: z.string().datetime(),
  end_time: z.string().datetime(),
  force: z.boolean().optional().default(false)
});
