import { teamController } from '../team.controller';
import { teamService } from '../team.service';

jest.mock('../team.service');

describe('TeamController Unit Tests', () => {
  let req: any;
  let res: any;

  beforeEach(() => {
    req = { params: {}, body: {}, query: {} };
    res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis(), send: jest.fn().mockReturnThis() };
    jest.clearAllMocks();
  });

  // list
  it('lists all team members (include_inactive=false by default)', async () => {
    (teamService.listAll as jest.Mock).mockResolvedValue([{ id: 'tm-1', name: 'Alice' }]);

    await teamController.list(req, res);

    expect(teamService.listAll).toHaveBeenCalledWith(false);
    expect(res.json).toHaveBeenCalledWith([{ id: 'tm-1', name: 'Alice' }]);
  });

  it('lists team members including inactive when include_inactive=true', async () => {
    req.query = { include_inactive: 'true' };
    (teamService.listAll as jest.Mock).mockResolvedValue([{ id: 'tm-1' }, { id: 'tm-2', active: false }]);

    await teamController.list(req, res);

    expect(teamService.listAll).toHaveBeenCalledWith(true);
  });

  it('returns 500 on list error', async () => {
    (teamService.listAll as jest.Mock).mockRejectedValue(new Error('DB error'));

    await teamController.list(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'DB error' });
  });

  // create
  it('creates a team member and returns 201', async () => {
    (teamService.create as jest.Mock).mockResolvedValue({ id: 'tm-new', name: 'Bob' });
    req.body = { name: 'Bob', role: 'INSTALADOR' };

    await teamController.create(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ id: 'tm-new', name: 'Bob' });
  });

  it('returns 400 on create error (message)', async () => {
    (teamService.create as jest.Mock).mockRejectedValue(new Error('Validation failed'));

    await teamController.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Validation failed' });
  });

  it('returns 400 on create error (errors array via ZodError)', async () => {
    const zodError: any = new Error();
    zodError.message = '';
    zodError.errors = [{ field: 'name', message: 'required' }];
    (teamService.create as jest.Mock).mockRejectedValue(zodError);

    await teamController.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: zodError.errors });
  });

  // update
  it('updates team member and returns 200', async () => {
    (teamService.update as jest.Mock).mockResolvedValue({ id: 'tm-1', name: 'Alice Updated' });
    req.params = { id: 'tm-1' };
    req.body = { name: 'Alice Updated' };

    await teamController.update(req, res);

    expect(res.json).toHaveBeenCalledWith({ id: 'tm-1', name: 'Alice Updated' });
  });

  it('returns 400 on update error', async () => {
    (teamService.update as jest.Mock).mockRejectedValue(new Error('Not found'));
    req.params = { id: 'tm-1' };

    await teamController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  // softDelete
  it('soft deletes member and returns 204', async () => {
    (teamService.softDelete as jest.Mock).mockResolvedValue(undefined);
    req.params = { id: 'tm-1' };

    await teamController.softDelete(req, res);

    expect(res.status).toHaveBeenCalledWith(204);
    expect(res.send).toHaveBeenCalled();
  });

  it('returns 404 on softDelete error', async () => {
    (teamService.softDelete as jest.Mock).mockRejectedValue(new Error('Member not found'));
    req.params = { id: 'tm-x' };

    await teamController.softDelete(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Member not found' });
  });
});
