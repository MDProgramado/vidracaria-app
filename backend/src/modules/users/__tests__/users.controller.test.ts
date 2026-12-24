import { usersController } from '../users.controller';
import { usersService } from '../users.service';

jest.mock('../users.service');

describe('UsersController Unit Tests', () => {
  let req: any;
  let res: any;

  beforeEach(() => {
    req = { params: {}, body: {}, query: {} };
    res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis(), send: jest.fn().mockReturnThis() };
    jest.clearAllMocks();
  });

  // getAll
  it('returns all users', async () => {
    (usersService.getAll as jest.Mock).mockResolvedValue([{ id: 'u1' }]);

    await usersController.getAll(req, res);

    expect(res.json).toHaveBeenCalledWith([{ id: 'u1' }]);
  });

  it('returns 500 on getAll error', async () => {
    (usersService.getAll as jest.Mock).mockRejectedValue(new Error('DB crash'));

    await usersController.getAll(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'DB crash' });
  });

  // getById
  it('returns user by id', async () => {
    req.params = { id: 'u1' };
    (usersService.getById as jest.Mock).mockResolvedValue({ id: 'u1', name: 'Alice' });

    await usersController.getById(req, res);

    expect(res.json).toHaveBeenCalledWith({ id: 'u1', name: 'Alice' });
  });

  it('returns 404 when user not found', async () => {
    req.params = { id: 'u-nonexistent' };
    (usersService.getById as jest.Mock).mockRejectedValue(new Error('User not found'));

    await usersController.getById(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'User not found' });
  });

  // create
  it('creates user and returns 201', async () => {
    req.body = { name: 'Bob', email: 'bob@test.com', password: 'secret', role: 'ADMIN' };
    (usersService.create as jest.Mock).mockResolvedValue({ id: 'u-new', name: 'Bob' });

    await usersController.create(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ id: 'u-new', name: 'Bob' });
  });

  it('returns 400 on create error', async () => {
    (usersService.create as jest.Mock).mockRejectedValue(new Error('Email already exists'));

    await usersController.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Email already exists' });
  });

  // update
  it('updates user and returns 200', async () => {
    req.params = { id: 'u1' };
    req.body = { name: 'Alice Updated' };
    (usersService.update as jest.Mock).mockResolvedValue({ id: 'u1', name: 'Alice Updated' });

    await usersController.update(req, res);

    expect(res.json).toHaveBeenCalledWith({ id: 'u1', name: 'Alice Updated' });
  });

  it('returns 400 on update error', async () => {
    req.params = { id: 'u1' };
    (usersService.update as jest.Mock).mockRejectedValue(new Error('Update failed'));

    await usersController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  // delete
  it('deletes user and returns 204', async () => {
    req.params = { id: 'u1' };
    (usersService.delete as jest.Mock).mockResolvedValue(undefined);

    await usersController.delete(req, res);

    expect(res.status).toHaveBeenCalledWith(204);
    expect(res.send).toHaveBeenCalled();
  });

  it('returns 400 on delete error', async () => {
    req.params = { id: 'u-x' };
    (usersService.delete as jest.Mock).mockRejectedValue(new Error('User not found'));

    await usersController.delete(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'User not found' });
  });
});
