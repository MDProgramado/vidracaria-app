import { scheduleController } from '../schedule.controller';
import { scheduleService } from '../schedule.service';

jest.mock('../schedule.service');

describe('ScheduleController Unit Tests', () => {
  let req: any;
  let res: any;

  beforeEach(() => {
    req = { params: {}, body: {}, query: {}, user: null };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis()
    };
    jest.clearAllMocks();
  });

  // list
  it('lists events for ADMIN role with no team_member_id filter', async () => {
    req.user = { role: 'ADMIN' };
    req.query = { start: '2026-08-01', end: '2026-08-31' };
    (scheduleService.listEvents as jest.Mock).mockResolvedValue([{ id: 'ev-1' }]);

    await scheduleController.list(req, res);

    expect(scheduleService.listEvents).toHaveBeenCalledWith(expect.objectContaining({
      start: '2026-08-01', end: '2026-08-31', status: undefined
    }));
    expect(res.json).toHaveBeenCalledWith([{ id: 'ev-1' }]);
  });

  it('forces INSTALADOR to view only their own schedule (teamMemberId)', async () => {
    req.user = { role: 'INSTALADOR', teamMemberId: 'tm-99' };
    req.query = { team_member_id: 'tm-other' }; // should be overridden
    (scheduleService.listEvents as jest.Mock).mockResolvedValue([{ id: 'ev-mine' }]);

    await scheduleController.list(req, res);

    expect(scheduleService.listEvents).toHaveBeenCalledWith(expect.objectContaining({
      team_member_id: 'tm-99'
    }));
  });

  it('INSTALADOR without teamMemberId uses original query param', async () => {
    req.user = { role: 'INSTALADOR', teamMemberId: undefined };
    req.query = { team_member_id: 'tm-1' };
    (scheduleService.listEvents as jest.Mock).mockResolvedValue([]);

    await scheduleController.list(req, res);

    // teamMemberId is falsy → does not override
    expect(scheduleService.listEvents).toHaveBeenCalledWith(expect.objectContaining({
      team_member_id: 'tm-1'
    }));
  });

  it('returns 500 on list error', async () => {
    req.user = { role: 'ADMIN' };
    (scheduleService.listEvents as jest.Mock).mockRejectedValue(new Error('DB error'));

    await scheduleController.list(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'DB error' });
  });

  // getPendingTasks
  it('gets pending tasks successfully', async () => {
    (scheduleService.getPendingTasks as jest.Mock).mockResolvedValue({ pendingVisits: [], pendingInstalls: [] });

    await scheduleController.getPendingTasks(req, res);

    expect(res.json).toHaveBeenCalledWith({ pendingVisits: [], pendingInstalls: [] });
  });

  it('returns 500 on getPendingTasks error', async () => {
    (scheduleService.getPendingTasks as jest.Mock).mockRejectedValue(new Error('Task error'));

    await scheduleController.getPendingTasks(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
  });

  // create
  it('creates event with force=false (default)', async () => {
    req.query = {};
    (scheduleService.createEvent as jest.Mock).mockResolvedValue({ id: 'ev-new' });

    await scheduleController.create(req, res);

    expect(scheduleService.createEvent).toHaveBeenCalledWith({}, false);
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('creates event with force=true', async () => {
    req.query = { force: 'true' };
    (scheduleService.createEvent as jest.Mock).mockResolvedValue({ id: 'ev-new' });

    await scheduleController.create(req, res);

    expect(scheduleService.createEvent).toHaveBeenCalledWith({}, true);
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('returns 409 conflict on create CONFLITO_AGENDA error', async () => {
    (scheduleService.createEvent as jest.Mock).mockRejectedValue(new Error('CONFLITO_AGENDA: Conflito'));

    await scheduleController.create(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ error: 'CONFLITO_AGENDA: Conflito', isConflict: true });
  });

  it('returns 400 on generic create error', async () => {
    (scheduleService.createEvent as jest.Mock).mockRejectedValue(new Error('Validation failed'));

    await scheduleController.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Validation failed' });
  });

  it('returns 400 with errors array when message is null', async () => {
    const err: any = new Error();
    err.message = null;
    err.errors = ['Invalid data'];
    (scheduleService.createEvent as jest.Mock).mockRejectedValue(err);

    await scheduleController.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: ['Invalid data'] });
  });

  // update
  it('updates event successfully', async () => {
    req.params = { id: 'ev-1' };
    req.query = { force: 'false' };
    (scheduleService.updateEvent as jest.Mock).mockResolvedValue({ id: 'ev-1', updated: true });

    await scheduleController.update(req, res);

    expect(res.json).toHaveBeenCalledWith({ id: 'ev-1', updated: true });
  });

  it('returns 409 conflict on update CONFLITO_AGENDA error', async () => {
    req.params = { id: 'ev-1' };
    (scheduleService.updateEvent as jest.Mock).mockRejectedValue(new Error('CONFLITO_AGENDA: Conflito'));

    await scheduleController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  it('returns 400 on generic update error', async () => {
    req.params = { id: 'ev-1' };
    (scheduleService.updateEvent as jest.Mock).mockRejectedValue(new Error('Event not found'));

    await scheduleController.update(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  // move
  it('moves event successfully', async () => {
    req.params = { id: 'ev-1' };
    (scheduleService.moveEvent as jest.Mock).mockResolvedValue({ id: 'ev-1', moved: true });

    await scheduleController.move(req, res);

    expect(res.json).toHaveBeenCalledWith({ id: 'ev-1', moved: true });
  });

  it('returns 409 on move CONFLITO_AGENDA error', async () => {
    req.params = { id: 'ev-1' };
    (scheduleService.moveEvent as jest.Mock).mockRejectedValue(new Error('CONFLITO_AGENDA: Conflito'));

    await scheduleController.move(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  it('returns 400 on generic move error', async () => {
    req.params = { id: 'ev-1' };
    (scheduleService.moveEvent as jest.Mock).mockRejectedValue(new Error('Invalid move'));

    await scheduleController.move(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  // remove
  it('removes event and returns 204', async () => {
    req.params = { id: 'ev-1' };
    (scheduleService.deleteEvent as jest.Mock).mockResolvedValue(undefined);

    await scheduleController.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(204);
    expect(res.send).toHaveBeenCalled();
  });

  it('returns 400 on remove error', async () => {
    req.params = { id: 'ev-x' };
    (scheduleService.deleteEvent as jest.Mock).mockRejectedValue(new Error('Event not found'));

    await scheduleController.remove(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  // checkConflicts
  it('checks conflicts successfully', async () => {
    req.query = { start: '2026-08-01T10:00:00Z', end: '2026-08-01T11:00:00Z', team_member_ids: 'tm-1,tm-2' };
    (scheduleService.checkConflicts as jest.Mock).mockResolvedValue([{ id: 'c-1' }]);

    await scheduleController.checkConflicts(req, res);

    expect(scheduleService.checkConflicts).toHaveBeenCalledWith(
      '2026-08-01T10:00:00Z', '2026-08-01T11:00:00Z', ['tm-1', 'tm-2'], undefined
    );
    expect(res.json).toHaveBeenCalledWith({ conflicts: [{ id: 'c-1' }] });
  });

  it('passes excludeId to checkConflicts when provided', async () => {
    req.query = {
      start: '2026-08-01T10:00:00Z',
      end: '2026-08-01T11:00:00Z',
      team_member_ids: 'tm-1',
      exclude_event_id: 'ev-exclude'
    };
    (scheduleService.checkConflicts as jest.Mock).mockResolvedValue([]);

    await scheduleController.checkConflicts(req, res);

    expect(scheduleService.checkConflicts).toHaveBeenCalledWith(
      expect.any(String), expect.any(String), ['tm-1'], 'ev-exclude'
    );
  });

  it('returns 400 when start is missing', async () => {
    req.query = { end: '2026-08-01T11:00:00Z', team_member_ids: 'tm-1' };

    await scheduleController.checkConflicts(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('returns 400 when end is missing', async () => {
    req.query = { start: '2026-08-01T10:00:00Z', team_member_ids: 'tm-1' };

    await scheduleController.checkConflicts(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('returns 400 when team_member_ids is empty', async () => {
    req.query = { start: '2026-08-01T10:00:00Z', end: '2026-08-01T11:00:00Z' };

    await scheduleController.checkConflicts(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('returns 500 on checkConflicts service error', async () => {
    req.query = { start: '2026-08-01T10:00:00Z', end: '2026-08-01T11:00:00Z', team_member_ids: 'tm-1' };
    (scheduleService.checkConflicts as jest.Mock).mockRejectedValue(new Error('DB error'));

    await scheduleController.checkConflicts(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
  });
});
