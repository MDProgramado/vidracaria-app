import { visitsController } from '../visits.controller';
import { visitService } from '../visits.service';

jest.mock('../visits.service');
jest.mock('../../../shared/imageProcessor', () => ({
  processUpload: jest.fn().mockResolvedValue({ optimizedUrl: '/opt.webp', thumbnailUrl: '/thumb.webp' })
}));

describe('VisitsController Unit Tests', () => {
  let req: any;
  let res: any;

  beforeEach(() => {
    req = { params: {}, body: {}, files: [] };
    res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
    jest.clearAllMocks();
  });

  it('schedules visit successfully', async () => {
    (visitService.scheduleVisit as jest.Mock).mockResolvedValue({ id: 'visit-1' });
    req.body = { budget_id: 'b-1', scheduled_at: new Date().toISOString() };

    await visitsController.schedule(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ id: 'visit-1' });
  });

  it('handles ZodError in schedule', async () => {
    const zodError = new Error('Zod validation failed');
    (zodError as any).name = 'ZodError';
    (zodError as any).errors = [{ message: 'Required field' }];
    (visitService.scheduleVisit as jest.Mock).mockRejectedValue(zodError);

    await visitsController.schedule(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('gets visits by budget', async () => {
    (visitService.getVisitsByBudget as jest.Mock).mockResolvedValue([{ id: 'v1' }]);
    req.params = { budgetId: 'b-100' };

    await visitsController.getByBudget(req, res);

    expect(res.json).toHaveBeenCalledWith([{ id: 'v1' }]);
  });

  it('registers measurement with uploaded files', async () => {
    (visitService.registerMeasurement as jest.Mock).mockResolvedValue({ id: 'm-1' });
    req.params = { id: 'v-1' };
    req.body = { real_width: 1000, real_height: 2000 };
    req.files = [{ buffer: Buffer.from('img'), originalname: 'test.jpg' }];

    await visitsController.registerMeasurement(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('handles ZodError in registerMeasurement', async () => {
    const zodError = new Error('Invalid input');
    (zodError as any).name = 'ZodError';
    (zodError as any).errors = ['Invalid number'];
    (visitService.registerMeasurement as jest.Mock).mockRejectedValue(zodError);

    req.params = { id: 'v-1' };
    await visitsController.registerMeasurement(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });
});
