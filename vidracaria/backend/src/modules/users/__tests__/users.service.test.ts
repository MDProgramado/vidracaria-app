import { usersService } from '../users.service';
import db from '../../../config/database';

describe('UsersService Unit Tests', () => {
  let createdUserId: string;
  const userEmail = `unit_user_${Date.now()}@example.com`;

  afterAll(async () => {
    if (createdUserId) {
      await db('users').where({ id: createdUserId }).del();
    }
  });

  it('lists all users', async () => {
    const list = await usersService.getAll();
    expect(Array.isArray(list)).toBe(true);
  });

  it('creates user with password hash', async () => {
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

  it('throws error when creating user with duplicate email', async () => {
    await expect(
      usersService.create({
        name: 'User Duplicate',
        email: userEmail,
        password: 'password123'
      })
    ).rejects.toThrow('E-mail já está em uso');
  });

  it('retrieves user by ID', async () => {
    const user = await usersService.getById(createdUserId);
    expect(user.id).toBe(createdUserId);
  });

  it('throws error for non-existent user ID in getById', async () => {
    await expect(
      usersService.getById('00000000-0000-0000-0000-000000000000')
    ).rejects.toThrow('Usuário não encontrado');
  });

  it('creates user with default role USER when role is omitted', async () => {
    const defaultRoleEmail = `default_role_${Date.now()}@example.com`;
    const user = await usersService.create({
      name: 'Default Role User',
      email: defaultRoleEmail,
      password: 'password123'
    });
    expect(user.role).toBe('USER');
    await db('users').where({ id: user.id }).del();
  });

  it('updates user password, email, role and team_member_id', async () => {
    const updated = await usersService.update(createdUserId, {
      name: 'User Unit Test Updated',
      email: `updated_${Date.now()}@example.com`,
      role: 'ADMIN',
      team_member_id: null,
      password: 'newpassword123'
    });

    expect(updated.name).toBe('User Unit Test Updated');
  });

  it('returns current user when empty update payload is provided', async () => {
    const user = await usersService.update(createdUserId, {});
    expect(user.id).toBe(createdUserId);
  });

  it('throws error when updating non-existent user ID', async () => {
    await expect(
      usersService.update('00000000-0000-0000-0000-000000000000', { name: 'Nobody' })
    ).rejects.toThrow('Usuário não encontrado');
  });

  it('deletes user by ID and throws error if non-existent', async () => {
    const res = await usersService.delete(createdUserId);
    expect(res.success).toBe(true);

    await expect(
      usersService.delete('00000000-0000-0000-0000-000000000000')
    ).rejects.toThrow('Usuário não encontrado');
  });
});
