import db from '../../config/database';
import bcrypt from 'bcrypt';

export const usersService = {
  async getAll() {
    return db('users').whereNull('deleted_at').select('id', 'name', 'email', 'role', 'team_member_id', 'created_at');
  },

  async getById(id: string) {
    const user = await db('users').where({ id }).whereNull('deleted_at').first('id', 'name', 'email', 'role', 'team_member_id', 'created_at');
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
    
    const existing = await db('users').where({ email }).whereNull('deleted_at').first();
    if (existing) {
      const err: any = new Error('E-mail já está em uso');
      err.statusCode = 409;
      throw err;
    }

    const password_hash = await bcrypt.hash(password, 12);
    
    const [user] = await db('users').insert({
      name,
      email,
      password_hash,
      role: role || 'USER',
      team_member_id: team_member_id || null
    }).returning(['id', 'name', 'email', 'role', 'team_member_id', 'created_at']);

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
      const existing = await db('users').where({ email: data.email }).whereNot({ id }).whereNull('deleted_at').first();
      if (existing) {
        const err: any = new Error('E-mail já está em uso');
        err.statusCode = 409;
        throw err;
      }
      updateData.email = data.email;
    }
    if (data.role) updateData.role = data.role;
    if (data.team_member_id !== undefined) updateData.team_member_id = data.team_member_id;
    if (data.password) {
      if (data.password.length < 6) throw new Error('A senha deve ter no mínimo 6 caracteres.');
      updateData.password_hash = await bcrypt.hash(data.password, 12);
    }

    if (Object.keys(updateData).length === 0) return this.getById(id);

    const [user] = await db('users')
      .where({ id })
      .whereNull('deleted_at')
      .update(updateData)
      .returning(['id', 'name', 'email', 'role', 'team_member_id', 'created_at']);
      
    if (!user) throw new Error('Usuário não encontrado');
    return user;
  },

  async delete(id: string) {
    const updatedCount = await db('users').where({ id }).whereNull('deleted_at').update({ deleted_at: db.fn.now() });
    if (updatedCount === 0) throw new Error('Usuário não encontrado');
    return { success: true };
  }
};
