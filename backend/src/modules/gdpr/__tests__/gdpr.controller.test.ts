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

  // Etapa 4: o pedido público por id de cliente (requestDeletion) saiu. O
  // pedido pelo link da empresa é testado em pedidoPorEmpresa.test.ts.
  it('ligar um pedido que já tem cliente dá 409', async () => {
    (gdprService.vincularCliente as jest.Mock).mockRejectedValue(new Error('O pedido já está ligado a um cliente'));
    req.params = { id: '00000000-0000-4000-8000-0000000000aa' };
    req.body = { client_id: '00000000-0000-4000-8000-0000000000bb' };

    await gdprController.vincularCliente(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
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
