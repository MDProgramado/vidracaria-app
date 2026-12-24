/**
 * Detecta a quantidade de peças iguais no pedido.
 * Ex.: "2 janelas", "3 box", "2un", "4 unidades", "10 peças".
 * Números seguidos de "folhas", "mm" ou parte de medidas (100x100) são ignorados.
 * @returns Quantidade (1 a 100). Sem quantidade explícita, retorna 1.
 */
const MAX_PIECES = 100;

const PRODUCT_WORDS =
  'box|janelas?|portas?|espelhos?|tampos?|vidros?|divis[oó]rias?|guarda[-\\s]?corpos?|sacadas?|coberturas?|fachadas?';

export function extractQuantityInfo(text: string): number {
  if (!text) return 1;
  const normalized = text.toLowerCase();

  const patterns = [
    // "2 janelas", "3 box"
    new RegExp(`(?:^|[^\\d.,x])(\\d{1,4})\\s+(?:${PRODUCT_WORDS})\\b`, 'i'),
    // "2un", "2 un", "4 unidades", "10 peças"
    /(?:^|[^\d.,x])(\d{1,4})\s*(?:un|und|unid|unidades?|pe[cç]as?|pcs?)\b/i,
  ];

  for (const pattern of patterns) {
    const match = normalized.match(pattern);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n >= 1 && n <= MAX_PIECES) return n;
    }
  }
  return 1;
}
