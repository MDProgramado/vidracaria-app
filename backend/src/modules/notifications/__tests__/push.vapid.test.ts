jest.mock('../../../config/database', () => jest.fn());
jest.mock('../../../shared/logger', () => ({ logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() } }));

const VAPID_VARS = ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'NODE_ENV'] as const;

function loadPushService(env: Partial<Record<(typeof VAPID_VARS)[number], string>>) {
  const saved = Object.fromEntries(VAPID_VARS.map((k) => [k, process.env[k]]));
  VAPID_VARS.forEach((k) => delete process.env[k]);
  Object.assign(process.env, env);
  let service: any;
  let db: any;
  jest.isolateModules(() => {
    service = require('../push.service').pushService;
    db = require('../../../config/database');
  });
  VAPID_VARS.forEach((k) => {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  });
  service.__db = db;
  return service;
}

describe('pushService VAPID keys', () => {
  it('does not use the public fallback keys in production', () => {
    const service = loadPushService({ NODE_ENV: 'production' });
    expect(service.getPublicKey()).toBe('');
  });

  it('uses the configured keys in production', () => {
    const webpush = require('web-push');
    const keys = webpush.generateVAPIDKeys();
    const service = loadPushService({
      NODE_ENV: 'production',
      VAPID_PUBLIC_KEY: keys.publicKey,
      VAPID_PRIVATE_KEY: keys.privateKey,
    });
    expect(service.getPublicKey()).toBe(keys.publicKey);
  });

  it('keeps the development keys outside production', () => {
    const service = loadPushService({ NODE_ENV: 'development' });
    expect(service.getPublicKey()).not.toBe('');
  });
});

describe('pushService.sendPushToCompany without keys', () => {
  it('does nothing in production when VAPID keys are missing', async () => {
    const service = loadPushService({ NODE_ENV: 'production' });
    const db = service.__db;
    await service.sendPushToCompany('00000000-0000-4000-8000-000000000001', { title: 't', message: 'm' });
    expect(db).not.toHaveBeenCalled();
  });
});
