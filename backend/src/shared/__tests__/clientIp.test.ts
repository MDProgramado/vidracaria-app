import express from 'express';
import request from 'supertest';
import { DEFAULT_TRUST_PROXY, isLocalOrPrivateIp, parseTrustProxy } from '../clientIp';

function appWith(trust: boolean | number | string) {
  const app = express();
  app.set('trust proxy', trust);
  app.get('/ip', (req, res) => res.send(req.ip));
  return app;
}

describe('parseTrustProxy', () => {
  it('usa o padrão de rede local quando não definido', () => {
    expect(parseTrustProxy(undefined)).toBe(DEFAULT_TRUST_PROXY);
    expect(parseTrustProxy('  ')).toBe(DEFAULT_TRUST_PROXY);
  });

  it('aceita false, true, número de saltos e lista', () => {
    expect(parseTrustProxy('false')).toBe(false);
    expect(parseTrustProxy('true')).toBe(true);
    expect(parseTrustProxy('2')).toBe(2);
    expect(parseTrustProxy('10.0.0.1, 10.0.0.2')).toBe('10.0.0.1, 10.0.0.2');
  });
});

describe('req.ip atrás do proxy (padrão)', () => {
  const app = appWith(parseTrustProxy(undefined));

  it('pega o IP real que o proxy local enviou', async () => {
    const res = await request(app).get('/ip').set('X-Forwarded-For', '203.0.113.5');
    expect(res.text).toBe('203.0.113.5');
  });

  it('ignora um X-Forwarded-For falso enviado pelo cliente', async () => {
    // O nginx acrescenta o IP real no fim; o que vem antes é do cliente.
    const res = await request(app).get('/ip').set('X-Forwarded-For', '1.2.3.4, 203.0.113.5');
    expect(res.text).toBe('203.0.113.5');
  });

  it('com TRUST_PROXY=false o cabeçalho é ignorado', async () => {
    const res = await request(appWith(false)).get('/ip').set('X-Forwarded-For', '203.0.113.5');
    expect(res.text).not.toBe('203.0.113.5');
  });
});

describe('isLocalOrPrivateIp', () => {
  it.each(['127.0.0.1', '::1', '::ffff:172.18.0.1', '10.1.2.3', '192.168.0.10', '172.16.0.1', '172.31.255.255'])(
    '%s é local ou privado',
    (ip) => expect(isLocalOrPrivateIp(ip)).toBe(true),
  );

  it.each(['203.0.113.5', '172.15.0.1', '172.32.0.1', '177.121.244.7'])('%s é público', (ip) =>
    expect(isLocalOrPrivateIp(ip)).toBe(false),
  );
});
