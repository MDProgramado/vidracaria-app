import db from '../../config/database';
import bcrypt from 'bcrypt';
import { scoped, withCompany } from '../../shared/companyScope';
import { conferirMembros } from '../../shared/vinculosDaEmpresa';

/**
 * E-mail único no sistema todo, não só na empresa. Usa a função do banco
 * app_email_em_uso, que enxerga os usuários de todas as empresas.
 */
async function emailEmUso(email: string, exceto: string | null): Promise<boolean> {
  const { rows } = await db.raw('SELECT app_email_em_uso(?, ?::uuid) AS em_uso', [email, exceto]);
  return rows[0].em_uso === true;
}

/** Os usuários da empresa, sem os apagados e sem o oculto de suporte (seção 7.7). */
function semSuporte() {
  return scoped('users').whereNull('deleted_at').where({ is_platform_support: false });
}

export const usersService = {
  async getAll() {
    return semSuporte().select('id', 'name', 'email', 'role', 'team_member_id', 'created_at');
  },

  async getById(id: string) {
    const user = await semSuporte().where({ id }).first('id', 'name', 'email', 'role', 'team_member_id', 'created_at');
    if (!user) throw new Error('Usuário não encontrado');
    return user;
  },

  async create(data: any) {
    const { name, email, password, role, team_member_id } = data;
    
    if (!name || !email || !password) {
      throw new Error('Nome, e-mail e senha são obrigatórios.');
    }
    if (password.length < 6) {
      throw new Error('A senha deve ter no mínimo 6 caracteres.');
    }
    
    // E-mail único no sistema todo, não só na empresa: é pelo e-mail que o
    // login descobre a empresa (seção 7.3 do desenho).
    if (await emailEmUso(email, null)) {
      const err: any = new Error('E-mail já está em uso');
      err.statusCode = 409;
      throw err;
    }

    await conferirMembros([team_member_id]);

    const password_hash = await bcrypt.hash(password, 12);
    
    const [user] = await db('users').insert(withCompany({
      name,
      email,
      password_hash,
      role: role || 'USER',
      team_member_id: team_member_id || null
    })).returning(['id', 'name', 'email', 'role', 'team_member_id', 'created_at']);

    // Welcome Notification
    const { notificationsService } = await import('../notifications/notifications.service');
    notificationsService.createNotification({
      user_id: user.id,
      title: 'Bem-vindo(a)!',
      message: `Bem-vindo(a) ao sistema Vidraçaria OS, ${user.name}!`,
      type: 'INFO',
      link: '/dashboard'
    }).catch(() => {});
    
    return user;
  },

  async update(id: string, data: any) {
    const updateData: any = {};
    if (data.name) updateData.name = data.name;
    if (data.email) {
      // E-mail único no sistema todo (seção 7.3).
      if (await emailEmUso(data.email, id)) {
        const err: any = new Error('E-mail já está em uso');
        err.statusCode = 409;
        throw err;
      }
      updateData.email = data.email;
    }
    if (data.role) updateData.role = data.role;
    if (data.team_member_id !== undefined) {
      await conferirMembros([data.team_member_id]);
      updateData.team_member_id = data.team_member_id;
    }
    if (data.password) {
      if (data.password.length < 6) throw new Error('A senha deve ter no mínimo 6 caracteres.');
      updateData.password_hash = await bcrypt.hash(data.password, 12);
    }

    if (Object.keys(updateData).length === 0) return this.getById(id);

    const [user] = await semSuporte()
      .where({ id })
      .update(updateData)
      .returning(['id', 'name', 'email', 'role', 'team_member_id', 'created_at']);
      
    if (!user) throw new Error('Usuário não encontrado');
    return user;
  },

  async delete(id: string) {
    const updatedCount = await semSuporte().where({ id }).update({ deleted_at: db.fn.now() });
    if (updatedCount === 0) throw new Error('Usuário não encontrado');
    return { success: true };
  }
};
