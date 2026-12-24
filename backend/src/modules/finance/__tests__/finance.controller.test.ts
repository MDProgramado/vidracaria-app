import { financeController } from '../finance.controller';
import { financeService } from '../finance.service';

jest.mock('../finance.service');

describe('FinanceController Unit Tests', () => {
  let req: any;
  let res: any;

  beforeEach(() => {
    req = { params: {}, body: {}, query: {} };
    res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
    jest.clearAllMocks();
  });

  // getReceivables
  it('returns receivables list with no filters', async () => {
    (financeService.getReceivables as jest.Mock).mockResolvedValue([{ id: 'r1' }]);

    await financeController.getReceivables(req, res);

    expect(financeService.getReceivables).toHaveBeenCalledWith({
      status: undefined, start: undefined, end: undefined, search: undefined
    });
    expect(res.json).toHaveBeenCalledWith([{ id: 'r1' }]);
  });

  it('passes query filters to getReceivables', async () => {
    req.query = { status: 'VENCIDO', start: '2026-01-01', end: '2026-12-31', search: 'Alice' };
    (financeService.getReceivables as jest.Mock).mockResolvedValue([]);

    await financeController.getReceivables(req, res);

    expect(financeService.getReceivables).toHaveBeenCalledWith({
      status: 'VENCIDO', start: '2026-01-01', end: '2026-12-31', search: 'Alice'
    });
  });

  it('returns 500 on getReceivables error', async () => {
    (financeService.getReceivables as jest.Mock).mockRejectedValue(new Error('DB Error'));

    await financeController.getReceivables(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'DB Error' });
  });

  // getSummary
  it('returns cash flow summary', async () => {
    (financeService.getSummary as jest.Mock).mockResolvedValue({ total_open: 1000, total_overdue: 200, total_upcoming: 300 });

    await financeController.getSummary(req, res);

    expect(res.json).toHaveBeenCalledWith({ total_open: 1000, total_overdue: 200, total_upcoming: 300 });
  });

  it('returns 500 on getSummary error', async () => {
    (financeService.getSummary as jest.Mock).mockRejectedValue(new Error('Summary error'));

    await financeController.getSummary(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
  });

  // registerPayment
  it('registers payment and returns 201', async () => {
    (financeService.registerPayment as jest.Mock).mockResolvedValue({ success: true, remaining_balance: 0 });
    req.body = { order_id: 'o-1', amount: 100, payment_method: 'PIX' };

    await financeController.registerPayment(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ success: true, remaining_balance: 0 });
  });

  it('returns 400 with errors array on ZodError', async () => {
    const zodErr: any = new Error('Validation');
    zodErr.name = 'ZodError';
    zodErr.errors = [{ path: ['amount'], message: 'Required' }];
    (financeService.registerPayment as jest.Mock).mockRejectedValue(zodErr);

    await financeController.registerPayment(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: zodErr.errors });
  });

  it('returns 400 with error message on generic error', async () => {
    (financeService.registerPayment as jest.Mock).mockRejectedValue(new Error('Payment exceeds balance'));

    await financeController.registerPayment(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Payment exceeds balance' });
  });

  // sendBill
  it('sends bill and returns whatsapp url', async () => {
    (financeService.sendBill as jest.Mock).mockResolvedValue({ url: 'https://wa.me/5511...' });
    req.params = { orderId: 'o-1' };

    await financeController.sendBill(req, res);

    expect(res.json).toHaveBeenCalledWith({ url: 'https://wa.me/5511...' });
  });

  it('returns 400 on sendBill error', async () => {
    (financeService.sendBill as jest.Mock).mockRejectedValue(new Error('Already fully paid'));
    req.params = { orderId: 'o-1' };

    await financeController.sendBill(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Already fully paid' });
  });
});
