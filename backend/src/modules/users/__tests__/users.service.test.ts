import { usersService } from '../users.service';
import db from '../../../config/database';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';

describe('UsersService Unit Tests', () => {
  let createdUserId: string;
  const userEmail = `unit_user_${Date.now()}@example.com`;

  afterAll(async () => {
    if (createdUserId) {
      await db('users').where({ id: createdUserId }).del();
    }
  });

  itNaEmpresa('lists all users', async () => {
    const list = await usersService.getAll();
    expect(Array.isArray(list)).toBe(true);
  });

  itNaEmpresa('creates user with password hash', async () => {
    const user = await usersService.create({
      name: 'User Unit Test',
      email: userEmail,
      password: 'password123',
      role: 'GERENTE'
    });

    expect(user).toHaveProperty('id');
    expect(user.email).toBe(userEmail);
    expect(user.role).toBe('GERENTE');
    createdUserId = user.id;
  });

  itNaEmpresa('throws error when creating user with duplicate email', async () => {
    await expect(
      usersService.create({
        name: 'User Duplicate',
        email: userEmail,
        password: 'password123'
      })
    ).rejects.toThrow('E-mail já está em uso');
  });

  itNaEmpresa('retrieves user by ID', async () => {
    const user = await usersService.getById(createdUserId);
    expect(user.id).toBe(createdUserId);
  });

  itNaEmpresa('throws error for non-existent user ID in getById', async () => {
    await expect(
      usersService.getById('00000000-0000-0000-0000-000000000000')
    ).rejects.toThrow('Usuário não encontrado');
  });

  itNaEmpresa('creates user with default role USER when role is omitted', async () => {
    const defaultRoleEmail = `default_role_${Date.now()}@example.com`;
    const user = await usersService.create({
      name: 'Default Role User',
      email: defaultRoleEmail,
      password: 'password123'
    });
    expect(user.role).toBe('USER');
    await db('users').where({ id: user.id }).del();
  });

  itNaEmpresa('updates user password, email, role and team_member_id', async () => {
    const updated = await usersService.update(createdUserId, {
      name: 'User Unit Test Updated',
      email: `updated_${Date.now()}@example.com`,
      role: 'ADMIN',
      team_member_id: null,
      password: 'newpassword123'
    });

    expect(updated.name).toBe('User Unit Test Updated');
  });

  itNaEmpresa('returns current user when empty update payload is provided', async () => {
    const user = await usersService.update(createdUserId, {});
    expect(user.id).toBe(createdUserId);
  });

  itNaEmpresa('throws error when updating non-existent user ID', async () => {
    await expect(
      usersService.update('00000000-0000-0000-0000-000000000000', { name: 'Nobody' })
    ).rejects.toThrow('Usuário não encontrado');
  });

  itNaEmpresa('deletes user by ID and throws error if non-existent', async () => {
    const res = await usersService.delete(createdUserId);
    expect(res.success).toBe(true);

    await expect(
      usersService.delete('00000000-0000-0000-0000-000000000000')
    ).rejects.toThrow('Usuário não encontrado');
  });
});
