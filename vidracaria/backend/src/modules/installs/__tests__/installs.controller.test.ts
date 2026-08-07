import { installsController } from '../installs.controller';
import { installsService } from '../installs.service';

jest.mock('../installs.service');
jest.mock('../../../shared/imageProcessor', () => ({
  processUpload: jest.fn().mockResolvedValue({ optimizedUrl: '/storage/uploads/mock-img.webp' })
}));

describe('InstallsController unit test branches', () => {
  let req: any;
  let res: any;

  beforeEach(() => {
    req = {
      params: { orderId: '00000000-0000-0000-0000-000000000000' },
      body: {},
      files: {},
      user: { id: 'test-user-123' }
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis()
    };
    jest.clearAllMocks();
  });

  it('completes install using base64 signature and photo_urls array in body', async () => {
    (installsService.completeInstall as jest.Mock).mockResolvedValue({ id: 'install-1', status: 'CONCLUIDO' });

    req.body = {
      photo_urls: ['/url1.png', '/url2.png'],
      signature: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      signed_by_name: 'John Doe'
    };

    await installsController.completeInstall(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalled();
  });

  it('completes install using client_signature_url in body', async () => {
    (installsService.completeInstall as jest.Mock).mockResolvedValue({ id: 'install-2', status: 'CONCLUIDO' });

    req.body = {
      client_signature_url: '/sig-url.png',
      signed_by_name: 'Jane Doe'
    };

    await installsController.completeInstall(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('handles error gracefully when completeInstall service throws', async () => {
    (installsService.completeInstall as jest.Mock).mockRejectedValue(new Error('OS não encontrada'));

    await installsController.completeInstall(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'OS não encontrada' });
  });
});
