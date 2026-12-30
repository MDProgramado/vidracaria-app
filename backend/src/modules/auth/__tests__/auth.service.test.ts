import { AuthService } from '../auth.service';
import db from '../../../config/database';

jest.mock('../../../config/database', () => {
  const mDb = jest.fn(() => mDb) as any;
  const usuario = { id: '1', name: 'Admin', role: 'ADMIN', company_id: 'empresa-1', password_hash: '$2b$10$abcdefghijklmnopqrstuv' };
  mDb.select = jest.fn().mockReturnThis();
  mDb.where = jest.fn().mockReturnThis();
  mDb.first = jest.fn().mockResolvedValue(usuario);
  // O login usa a função do banco app_usuario_para_login, por db.raw.
  mDb.raw = jest.fn().mockResolvedValue({ rows: [usuario] });
  mDb.insert = jest.fn().mockReturnThis();
  mDb.update = jest.fn().mockReturnThis();
  mDb.returning = jest.fn().mockResolvedValue([{ id: '1' }]);
  
  return {
    __esModule: true,
    default: mDb
  };
});

jest.mock('../../../shared/companyStatus', () => ({
  companyIsActive: jest.fn().mockResolvedValue(true),
}));

jest.mock('bcrypt', () => ({
  compare: jest.fn().mockResolvedValue(true),
  hash: jest.fn().mockResolvedValue('hash')
}));

jest.mock('jsonwebtoken', () => ({
  sign: jest.fn().mockReturnValue('token')
}));

describe('Auth Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should login successfully', async () => {
    const res = await AuthService.login({ email: 'admin@test.com', password: '123' });
    expect(res).toBeDefined();
    expect(res.accessToken).toBe('token');
    expect(res.user.id).toBe('1');
  });

  it('should get me profile', async () => {
    const user = await AuthService.getMe('1');
    expect(user).toBeDefined();
    expect(user?.name).toBe('Admin');
  });
});
