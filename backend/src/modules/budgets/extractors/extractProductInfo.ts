export interface ProductInfo {
  type: string;
  subtype: string;
  folhas: number;
}

export function extractProductInfo(text: string): ProductInfo | null {
  if (!text) return null;
  const normalized = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  
  const productPatterns = [
    { pattern: /box.*(?:de\s+)?canto/, type: 'BOX', subtype: 'CANTO', defaultFolhas: 2 },
    { pattern: /box.*4\s*folhas/, type: 'BOX', subtype: 'CORRER_4F', defaultFolhas: 4 },
    { pattern: /box.*2\s*folhas/, type: 'BOX', subtype: 'CORRER_2F', defaultFolhas: 2 },
    { pattern: /box/, type: 'BOX', subtype: 'CORRER_2F', defaultFolhas: 2 },
    { pattern: /janela.*(?:de\s+)?abrir|maxim[-\s]?ar/, type: 'JANELA', subtype: 'ABRIR', defaultFolhas: 1 },
    { pattern: /janela.*4\s*folhas/, type: 'JANELA', subtype: 'CORRER_4F', defaultFolhas: 4 },
    { pattern: /janela/, type: 'JANELA', subtype: 'CORRER_2F', defaultFolhas: 2 },
    { pattern: /porta.*(?:de\s+)?correr|porta.*deslizante/, type: 'PORTA', subtype: 'CORRER_1F', defaultFolhas: 2 },
    { pattern: /porta.*vidro/, type: 'PORTA', subtype: 'ABRIR', defaultFolhas: 1 },
    { pattern: /espelho/, type: 'ESPELHO', subtype: 'MOLDURA', defaultFolhas: 1 },
    { pattern: /tampo|mesa.*vidro/, type: 'TAMPO_MESA', subtype: 'PADRAO', defaultFolhas: 1 },
    { pattern: /sacada|envidra[cç]amento|fechamento.*varanda/, type: 'SACADA', subtype: 'RETRATIL', defaultFolhas: 1 },
    { pattern: /guarda[-\s]?corpo|parapeito/, type: 'GUARDA_CORPO', subtype: 'PADRAO', defaultFolhas: 1 },
    { pattern: /fachada|pele.*vidro/, type: 'FACHADA', subtype: 'PADRAO', defaultFolhas: 1 },
    { pattern: /divis[oó]ria/, type: 'DIVISORIA', subtype: 'PADRAO', defaultFolhas: 1 },
    { pattern: /cobertura|telhado.*vidro/, type: 'COBERTURA', subtype: 'PADRAO', defaultFolhas: 1 },
  ];

  for (const { pattern, type, subtype, defaultFolhas } of productPatterns) {
    if (pattern.test(normalized)) {
      const matchFolhas = normalized.match(/(\d+)\s*folhas?/);
      const folhas = matchFolhas ? parseInt(matchFolhas[1], 10) : defaultFolhas;
      return { type, subtype, folhas };
    }
  }
  return null;
}
