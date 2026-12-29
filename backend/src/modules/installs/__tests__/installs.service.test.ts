import db from '../../../config/database';
import { installsService } from '../installs.service';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';

jest.mock('../../../config/database', () => {
  const mTrx = jest.fn(() => mTrx) as any;
  mTrx.insert = jest.fn().mockResolvedValue([1]);
  mTrx.where = jest.fn().mockReturnThis();
  mTrx.first = jest.fn().mockResolvedValue({ id: 'order-1', status: 'PRONTO_PARA_INSTALACAO' });
  mTrx.update = jest.fn().mockResolvedValue([1]);

  const mDb = jest.fn(() => mDb) as any;
  mDb.transaction = jest.fn((cb: any) => cb(mTrx));
  mDb.insert = jest.fn().mockResolvedValue([1]);
  mDb.where = jest.fn().mockReturnThis();
  mDb.update = jest.fn().mockResolvedValue([1]);
  return {
    __esModule: true,
    default: mDb
  };
});

describe('Installs Service', () => {
  itNaEmpresa('should throw error if no photo supplied', async () => {
    await expect(
      installsService.completeInstall('order-1', { refused: false, signed_by_name: 'John' }, [], 'sig.png')
    ).rejects.toThrow('ANTI-010');
  });

  itNaEmpresa('should throw error if refused and less than 2 photos supplied', async () => {
    await expect(
      installsService.completeInstall('order-1', { refused: true, refusal_reason: 'Don’t want to sign' }, ['photo1.png'], '')
    ).rejects.toThrow('ANTI-011');
  });

  itNaEmpresa('should throw error if not refused and signatureUrl missing', async () => {
    await expect(
      installsService.completeInstall('order-1', { refused: false, signed_by_name: 'John' }, ['photo1.png'], '')
    ).rejects.toThrow('ANTI-011');
  });

  itNaEmpresa('should complete install successfully with signature', async () => {
    const res = await installsService.completeInstall(
      'order-1',
      { refused: false, signed_by_name: 'John' },
      ['photo1.png'],
      'http://s3/signature.png'
    );
    expect(res).toEqual({ success: true });
  });

  itNaEmpresa('should complete install successfully when refused with >=2 photos', async () => {
    const res = await installsService.completeInstall(
      'order-1',
      { refused: true, refusal_reason: 'Away' },
      ['photo1.png', 'photo2.png']
    );
    expect(res).toEqual({ success: true });
  });
});
