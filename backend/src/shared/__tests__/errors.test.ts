import {
  AppError,
  ValidationError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  ConflictError
} from '../errors';

describe('Custom Error Classes Unit Tests', () => {
  it('instantiates AppError correctly', () => {
    const err = new AppError('Generic error', 500, 'INTERNAL_ERROR', [{ field: 'test' }]);
    expect(err.message).toBe('Generic error');
    expect(err.statusCode).toBe(500);
    expect(err.code).toBe('INTERNAL_ERROR');
    expect(err.details).toEqual([{ field: 'test' }]);
  });

  it('instantiates ValidationError correctly', () => {
    const err = new ValidationError('Field is required', [{ field: 'name' }]);
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(err.details).toEqual([{ field: 'name' }]);
  });

  it('instantiates NotFoundError correctly', () => {
    const err = new NotFoundError('Cliente');
    expect(err.statusCode).toBe(404);
    expect(err.code).toBe('NOT_FOUND');
    expect(err.message).toBe('Cliente não encontrado(a)');
  });

  it('instantiates UnauthorizedError with defaults or custom message', () => {
    const errDefault = new UnauthorizedError();
    expect(errDefault.statusCode).toBe(401);
    expect(errDefault.code).toBe('UNAUTHORIZED');
    expect(errDefault.message).toBe('Não autorizado');

    const errCustom = new UnauthorizedError('Token expirado');
    expect(errCustom.message).toBe('Token expirado');
  });

  it('instantiates ForbiddenError with defaults or custom message', () => {
    const errDefault = new ForbiddenError();
    expect(errDefault.statusCode).toBe(403);
    expect(errDefault.code).toBe('FORBIDDEN');

    const errCustom = new ForbiddenError('Sem permissão');
    expect(errCustom.message).toBe('Sem permissão');
  });

  it('instantiates ConflictError correctly', () => {
    const err = new ConflictError('Conflito de registro');
    expect(err.statusCode).toBe(409);
    expect(err.code).toBe('CONFLICT');
    expect(err.message).toBe('Conflito de registro');
  });
});
