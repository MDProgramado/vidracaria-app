import { backupController } from '../backup.controller';
import { BackupService } from '../backup.service';

jest.mock('../backup.service');

describe('BackupController Unit Tests', () => {
  let req: any;
  let res: any;
  let next: jest.Mock;

  beforeEach(() => {
    req = {};
    res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
    next = jest.fn();
    jest.clearAllMocks();
  });

  it('triggers backup manually', async () => {
    (BackupService.runBackup as jest.Mock).mockResolvedValue({ status: 'SUCCESS' });

    await backupController.triggerBackup(req, res, next);

    expect(res.json).toHaveBeenCalledWith({
      message: 'Backup executado com sucesso.',
      status: { status: 'SUCCESS' }
    });
  });

  it('passes error to next in triggerBackup', async () => {
    const error = new Error('Backup failed');
    (BackupService.runBackup as jest.Mock).mockRejectedValue(error);

    await backupController.triggerBackup(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
  });

  it('gets backup status', async () => {
    (BackupService.getStatus as jest.Mock).mockReturnValue({ status: 'SUCCESS', isOutdated: false });

    await backupController.getStatus(req, res, next);

    expect(res.json).toHaveBeenCalledWith({ status: 'SUCCESS', isOutdated: false });
  });
});
