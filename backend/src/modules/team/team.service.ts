import { scoped, withCompany } from '../../shared/companyScope';
import db from '../../config/database';
import { CreateTeamMemberSchema, UpdateTeamMemberSchema } from './team.schema';

export const teamService = {
  async listAll(includeInactive = false) {
    let query = scoped('team_members').orderBy('name', 'asc');
    if (!includeInactive) {
      query = query.where('is_active', true);
    }
    return await query;
  },

  async create(data: any) {
    const validated = CreateTeamMemberSchema.parse(data);
    const [member] = await db('team_members').insert(withCompany(validated)).returning('*');
    return member;
  },

  async update(id: string, data: any) {
    const validated = UpdateTeamMemberSchema.parse(data);
    const [updated] = await scoped('team_members')
      .where('id', id)
      .update(validated)
      .returning('*');
    
    if (!updated) throw new Error('Membro da equipe não encontrado');
    return updated;
  },

  async softDelete(id: string) {
    const [deleted] = await scoped('team_members')
      .where('id', id)
      .update({ is_active: false })
      .returning('*');
      
    if (!deleted) throw new Error('Membro da equipe não encontrado');
    return deleted;
  }
};
