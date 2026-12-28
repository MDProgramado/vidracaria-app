import { 
  extractProductType, 
  extractMeasures, 
  extractGlassType, 
  extractLaborRequest 
} from '../parser';
import { extractSingleMeasureM } from '../extractors/extractMeasuresInfo';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';

describe('Budget Parser Unit Tests - Regression Prevention', () => {

  describe('extractProductType', () => {
    it('should correctly identify BOX de CANTO', () => {
      expect(extractProductType('orçamento box de canto fume')).toEqual({ type: 'BOX', subtype: 'CANTO', folhas: 2 });
    });

    it('should correctly identify JANELA de 4 FOLHAS', () => {
      expect(extractProductType('janela 4 folhas vidro incolor')).toEqual({ type: 'JANELA', subtype: 'CORRER_4F', folhas: 4 });
    });

    it('should correctly identify PORTA', () => {
      expect(extractProductType('orçamento de porta de vidro')).toEqual({ type: 'PORTA', subtype: 'ABRIR', folhas: 1 });
    });

    it('should return null for unknown products', () => {
      expect(extractProductType('queria um armário de cozinha')).toBeNull();
    });

    it('should handle case insensitivity and accents', () => {
      expect(extractProductType('JánElA 2 FôLhAs')).toEqual({ type: 'JANELA', subtype: 'CORRER_2F', folhas: 2 });
    });
  });

  describe('extractMeasures (20 cases)', () => {
    // 1. Padrão cm x cm
    it('Case 1: Standard cm x cm', () => {
      expect(extractMeasures('tamanho 150x200 cm')).toEqual({ width: 150, height: 200 });
    });
    // 2. Padrão com "por"
    it('Case 2: "por" in cm', () => {
      expect(extractMeasures('medida de 120 por 100')).toEqual({ width: 120, height: 100 });
    });
    // 3. Padrão m x m com ponto
    it('Case 3: m x m with dots', () => {
      expect(extractMeasures('tamanho 1.5 x 2.0')).toEqual({ width: 150, height: 200 });
    });
    // 4. Padrão m x m com virgula
    it('Case 4: m x m with comma', () => {
      expect(extractMeasures('tamanho 1,5 x 2,0')).toEqual({ width: 150, height: 200 });
    });
    // 5. Medidas quebradas em metros
    it('Case 5: Broken meters', () => {
      expect(extractMeasures('0.85 x 1.25m')).toEqual({ width: 85, height: 125 });
    });
    // 6. Espaçamento irregular
    it('Case 6: Irregular spacing', () => {
      expect(extractMeasures(' 100   x 200  ')).toEqual({ width: 100, height: 200 });
    });
    // 7. Sem identificador de X ou POR
    it('Case 7: Only numbers', () => {
      expect(extractMeasures('tamanho 150 200')).toEqual({ width: null, height: null }); // Regra atual não captura se não tiver x/por
    });
    // 8. Letras aleatórias misturadas
    it('Case 8: Mixed characters', () => {
      expect(extractMeasures('X100x200X')).toEqual({ width: 100, height: 200 });
    });
    // 9. Medida com X maiúsculo
    it('Case 9: Uppercase X', () => {
      expect(extractMeasures('150X150')).toEqual({ width: 150, height: 150 });
    });
    // 10. Medida sem separadores óbvios de texto (grudados)
    it('Case 10: Cluttered text', () => {
      expect(extractMeasures('vidro150x180blabla')).toEqual({ width: 150, height: 180 });
    });
    // 11. Medida 0 (Zero) - deve rejeitar ou retornar null (caso limite)
    it('Case 11: Zero measures', () => {
      const result = extractMeasures('0x0');
      expect(result).toEqual({ width: null, height: null });
    });
    // 12. Medidas negativas (não devem ser extraídas por regex padrão)
    it('Case 12: Negative measures', () => {
      const result = extractMeasures('-150x-200');
      // Now it properly rejects negative values
      expect(result).toEqual({ width: null, height: null });
    });
    // 13. Centímetros com virgula e m misturado
    it('Case 13: Mix cm and float', () => {
      expect(extractMeasures('1,50x2,00')).toEqual({ width: 150, height: 200 });
    });
    // 14. Largura muito alta (4000cm) - limite mas válido de extrair
    it('Case 14: Very large numbers', () => {
      expect(extractMeasures('4000x5000')).toEqual({ width: 4000, height: 5000 });
    });
    // 15. Formato com espaços e "por"
    it('Case 15: Spaces with "por"', () => {
      expect(extractMeasures('1.5  por  2.0')).toEqual({ width: 150, height: 200 });
    });
    // 16. Expressão com "m" no final (1.5x2m)
    it('Case 16: "m" suffix', () => {
      expect(extractMeasures('1.5x2m')).toEqual({ width: 150, height: 200 });
    });
    // 17. Expressão com "cm" no final
    it('Case 17: "cm" suffix', () => {
      expect(extractMeasures('150x200cm')).toEqual({ width: 150, height: 200 });
    });
    // 18. Sem medidas explícitas
    it('Case 18: No measures', () => {
      expect(extractMeasures('preciso de um vidro temperado')).toEqual({ width: null, height: null });
    });
    // 19. Duas medidas na mesma frase (pega a primeira)
    it('Case 19: Multiple measures in phrase', () => {
      expect(extractMeasures('quero 100x200 e depois um 50x50')).toEqual({ width: 100, height: 200 });
    });
    // 20. Medida mal formada
    it('Case 20: Malformed measures', () => {
      expect(extractMeasures('150 x ')).toEqual({ width: null, height: null });
    });
  });

  describe('extractGlassType', () => {
    it('should identify temperado and thickness', () => {
      expect(extractGlassType('vidro temperado 8mm')).toEqual({ category: 'Temperado', thickness: 8 });
    });

    it('should identify comum without thickness', () => {
      expect(extractGlassType('vidro comum incolor')).toEqual({ category: 'Comum', thickness: null });
    });
    
    it('should extract 10mm correctly', () => {
      expect(extractGlassType('temperado 10 mm')).toEqual({ category: 'Temperado', thickness: 10 });
    });
  });

  describe('extractSingleMeasureM', () => {
    it('should extract single measure in meters: "janela 1,5m"', () => {
      expect(extractSingleMeasureM('montar orçamento de janela 1,5m 550 o metro quadrado')).toBe(1.5);
    });

    it('should extract single measure in meters with dot: "porta 1.20m"', () => {
      expect(extractSingleMeasureM('porta 1.20m')).toBe(1.2);
    });

    it('should extract "box 2m"', () => {
      expect(extractSingleMeasureM('box 2m')).toBe(2);
    });

    it('should NOT confuse with "550 o metro quadrado"', () => {
      expect(extractSingleMeasureM('box 550 o metro quadrado')).toBeNull();
    });

    it('should NOT confuse with "m2" area notation', () => {
      expect(extractSingleMeasureM('janela 120m2')).toBeNull();
    });

    it('should return null when no single meter measure', () => {
      expect(extractSingleMeasureM('janela 200x200 temperado')).toBeNull();
    });
  });

  describe('extractLaborRequest', () => {
    it('should return true if installation is requested', () => {
      expect(extractLaborRequest('com instalação inclusa')).toBe(true);
      expect(extractLaborRequest('preciso de mao de obra')).toBe(true);
      expect(extractLaborRequest('favor incluir instalacao')).toBe(true);
    });

    it('should return false if installation is not mentioned', () => {
      expect(extractLaborRequest('só o material, eu mesmo monto')).toBe(false);
      expect(extractLaborRequest('apenas entrega')).toBe(false);
    });
  });

  describe('parseBudgetText integration', () => {
    itNaEmpresa('should parse full text', async () => {
      // Need to import parseBudgetText at top if not imported
      const { parseBudgetText } = require('../parser');
      const result = await parseBudgetText('quero orçamento de janela 2 folhas 150x200 vidro temperado 8mm com instalacao');
      expect(result.product_type).toBe('JANELA');
      expect(result.width_cm).toBe(150);
      expect(result.height_cm).toBe(200);
      expect(result.include_labor).toBe(true);
    });

    it('should handle incomplete text and return warnings', async () => {
      const { parseBudgetText } = require('../parser');
      const result = await parseBudgetText('quero um orçamento');
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.ambiguous_fields).toContain('product_type');
      expect(result.ambiguous_fields).toContain('width');
      expect(result.ambiguous_fields).toContain('height');
    });
  });
});
