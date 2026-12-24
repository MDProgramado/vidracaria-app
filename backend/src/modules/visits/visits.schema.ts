import { z } from 'zod';

const BaseScheduleSchema = z.object({
  budget_id: z.string().uuid("ID de orçamento inválido").optional(),
  order_id: z.string().uuid("ID de OS inválido").optional(),
  event_type: z.enum(['VISITA_TECNICA', 'INSTALACAO', 'MANUTENCAO']),
  start_time: z.string().datetime(),
  end_time: z.string().datetime(),
  team_member_ids: z.array(z.string().uuid("ID de membro da equipe inválido")).default([]),
  address: z.string().max(500).optional(),
  obs: z.string().optional()
});

export const ScheduleVisitSchema = BaseScheduleSchema.refine(data => data.budget_id || data.order_id, {
  message: "É obrigatório vincular a visita a um orçamento ou ordem de serviço",
  path: ["budget_id"]
});

export const UpdateScheduleSchema = BaseScheduleSchema.partial();

export const MeasureVisitSchema = z.object({
  measurer_id: z.string().uuid("ID de medidor inválido"),
  original_width: z.number().positive("Largura original deve ser positiva").optional(),
  original_height: z.number().positive("Altura original deve ser positiva").optional(),
  real_width: z.number().positive("Largura real deve ser positiva"),
  real_height: z.number().positive("Altura real deve ser positiva"),
  obs: z.string().optional()
});
