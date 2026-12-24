/**
 * Quais proxies o Express aceita para descobrir o IP real (req.ip).
 *
 * Em produção o pedido passa pelo nginx do servidor e pela rede do Docker,
 * então o backend sempre vê um IP interno (ex.: 172.18.0.1). O padrão confia
 * só em endereços locais e de rede privada. O IP real vem do X-Forwarded-For,
 * e um cliente com IP público não consegue falsificá-lo.
 *
 * TRUST_PROXY aceita o mesmo que o Express: "false", um número de saltos
 * ou uma lista de IPs/sub-redes.
 */
export const DEFAULT_TRUST_PROXY = 'loopback, linklocal, uniquelocal';

export function parseTrustProxy(value: string | undefined): boolean | number | string {
  const v = (value ?? '').trim();
  if (v === '') return DEFAULT_TRUST_PROXY;
  if (v === 'false') return false;
  if (v === 'true') return true;
  if (/^\d+$/.test(v)) return Number(v);
  return v;
}

/** IP de loopback ou de rede privada (10/8, 172.16/12, 192.168/16). */
export function isLocalOrPrivateIp(ip: string): boolean {
  const v = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  return (
    v === '127.0.0.1' ||
    v === '::1' ||
    v === 'localhost' ||
    v.startsWith('10.') ||
    v.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(v)
  );
}
