import { gdprController } from '../gdpr.controller';
import { gdprService } from '../gdpr.service';

jest.mock('../gdpr.service');

describe('GdprController Unit Tests', () => {
  let req: any;
  let res: any;

  beforeEach(() => {
    req = { params: {}, body: {}, user: { userId: 'admin-1' } };
    res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
    jest.clearAllMocks();
  });

  it('requests deletion for client', async () => {
    (gdprService.requestDeletion as jest.Mock).mockResolvedValue({ id: 'req-1' });
    req.body = { clientId: 'client-1' };

    await gdprController.requestDeletion(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ id: 'req-1' });
  });

  it('handles validation error when clientId is missing in requestDeletion', async () => {
    req.body = {};

    await gdprController.requestDeletion(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('handles service error in requestDeletion', async () => {
    (gdprService.requestDeletion as jest.Mock).mockRejectedValue(new Error('Client not found'));
    req.body = { clientId: 'client-1' };

    await gdprController.requestDeletion(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('gets all GDPR requests for admin', async () => {
    (gdprService.getRequests as jest.Mock).mockResolvedValue([{ id: 'req-1' }]);

    await gdprController.getRequests(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith([{ id: 'req-1' }]);
  });

  it('handles error in getRequests', async () => {
    (gdprService.getRequests as jest.Mock).mockRejectedValue(new Error('DB Error'));

    await gdprController.getRequests(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('processes deletion request with authenticated admin', async () => {
    (gdprService.processDeletion as jest.Mock).mockResolvedValue({ success: true });
    req.params = { id: 'req-1' };

    await gdprController.processDeletion(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true });
  });

  it('returns 401 when adminId is missing in processDeletion', async () => {
    req.user = undefined;
    req.params = { id: 'req-1' };

    await gdprController.processDeletion(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });
});
