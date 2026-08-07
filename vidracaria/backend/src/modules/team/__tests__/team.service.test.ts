import { teamService } from '../team.service';
import db from '../../../config/database';

describe('TeamService Unit Tests', () => {
  let createdMemberId: string;

  afterAll(async () => {
    if (createdMemberId) {
      await db('team_members').where({ id: createdMemberId }).del();
    }
  });

  it('lists active team members', async () => {
    const activeMembers = await teamService.listAll(false);
    expect(Array.isArray(activeMembers)).toBe(true);
  });

  it('lists all team members including inactive', async () => {
    const allMembers = await teamService.listAll(true);
    expect(Array.isArray(allMembers)).toBe(true);
  });

  it('creates team member', async () => {
    const member = await teamService.create({
      name: 'Instalador Unit Test',
      role: 'INSTALADOR',
      phone: '11999887766'
    });

    expect(member).toHaveProperty('id');
    expect(member.name).toBe('Instalador Unit Test');
    createdMemberId = member.id;
  });

  it('updates team member details', async () => {
    const updated = await teamService.update(createdMemberId, {
      name: 'Instalador Unit Test Updated',
      phone: '11999887766'
    });

    expect(updated.name).toBe('Instalador Unit Test Updated');
  });

  it('throws error updating non-existent team member', async () => {
    await expect(
      teamService.update('00000000-0000-0000-0000-000000000000', { name: 'Nobody' })
    ).rejects.toThrow('Membro da equipe não encontrado');
  });

  it('soft deletes team member', async () => {
    const deleted = await teamService.softDelete(createdMemberId);
    expect(deleted.is_active).toBe(false);
  });

  it('throws error soft deleting non-existent team member', async () => {
    await expect(
      teamService.softDelete('00000000-0000-0000-0000-000000000000')
    ).rejects.toThrow('Membro da equipe não encontrado');
  });
});
