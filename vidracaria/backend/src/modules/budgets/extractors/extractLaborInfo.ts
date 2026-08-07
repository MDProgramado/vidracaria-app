export function extractLaborInfo(text: string): boolean {
  if (!text) return false;
  const normalized = text.toLowerCase();
  return /instala[cç][aã]o|instalado|colocar|m[aã]o\s*de\s*obra/.test(normalized);
}
