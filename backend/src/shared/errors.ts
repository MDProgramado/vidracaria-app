/**
 * Classes de erro customizadas do sistema.
 * Conforme SDD Seção 12.2 - Estrutura de Respostas API.
 */

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown[];

  constructor(message: string, statusCode: number, code: string, details?: unknown[]) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    // new.target mantém a subclasse: instanceof EmpresaBloqueadaError precisa funcionar.
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown[]) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string) {
    super(`${resource} não encontrado(a)`, 404, 'NOT_FOUND');
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Não autorizado') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Acesso negado') {
    super(message, 403, 'FORBIDDEN');
  }
}

/** Empresa bloqueada ou apagada (seção 7.6 do desenho). */
export class EmpresaBloqueadaError extends AppError {
  constructor() {
    super('Acesso suspenso. Fale com o suporte.', 403, 'EMPRESA_BLOQUEADA');
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, 'CONFLICT');
  }
}
