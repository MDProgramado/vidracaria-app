import { asyncContext } from '../asyncContext';
import { addContextInfo } from '../logger';

describe('logger - addContextInfo format branches', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('formats log without any async context (context is undefined)', () => {
    jest.spyOn(asyncContext, 'getStore').mockReturnValue(undefined);

    const formatter = addContextInfo();
    const info: any = formatter.transform({ level: 'info', message: 'test without context' });

    expect(info.requestId).toBeUndefined();
    expect(info.userId).toBeUndefined();
  });

  it('formats log with context containing requestId only (no userId)', () => {
    jest.spyOn(asyncContext, 'getStore').mockReturnValue({ requestId: 'req-abc-123' } as any);

    const formatter = addContextInfo();
    const info: any = formatter.transform({ level: 'info', message: 'test with requestId only' });

    expect(info.requestId).toBe('req-abc-123');
    expect(info.userId).toBeUndefined();
  });

  it('formats log with full context (requestId + userId)', () => {
    jest.spyOn(asyncContext, 'getStore').mockReturnValue({ requestId: 'req-xyz', userId: 'user-999' } as any);

    const formatter = addContextInfo();
    const info: any = formatter.transform({ level: 'info', message: 'test with full context' });

    expect(info.requestId).toBe('req-xyz');
    expect(info.userId).toBe('user-999');
  });
});
