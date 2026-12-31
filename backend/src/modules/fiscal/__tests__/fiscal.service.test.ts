import { fiscalService } from '../fiscal.service';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';

// ─── Mock do banco de dados ────────────────────────────────────────────────────
jest.mock('../../../config/database', () => {
  const mockDb: any = jest.fn(() => mockDb);

  // Chainable query builder
  mockDb.where = jest.fn(() => mockDb);
  mockDb.whereNull = jest.fn(() => mockDb);
  mockDb.leftJoin = jest.fn(() => mockDb);
  mockDb.join = jest.fn(() => mockDb);
  mockDb.select = jest.fn(() => mockDb);
  mockDb.orderBy = jest.fn(() => mockDb);
  mockDb.first = jest.fn(() => Promise.resolve(null));
  mockDb.insert = jest.fn(() => mockDb);
  mockDb.returning = jest.fn(() => Promise.resolve([{}]));
  mockDb.update = jest.fn(() => Promise.resolve(1));

  return { __esModule: true, default: mockDb };
});

// ─── Mock do logger ───────────────────────────────────────────────────────────
jest.mock('../../../shared/logger', () => ({
  __esModule: true,
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

// ─── Mock do storage ──────────────────────────────────────────────────────────
jest.mock('../../../shared/storage', () => ({
  __esModule: true,
  storage: {
    saveFile: jest.fn(),
    salvarCertificado: jest.fn().mockResolvedValue('privado:companies/x/certificados/certificado_1.pfx'),
    deleteFile: jest.fn().mockResolvedValue(undefined),
  },
}));

const getMockDb = () => require('../../../config/database').default;

describe('fiscalService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ─── validateFiscalConfig ───────────────────────────────────────────────────

  describe('validateFiscalConfig', () => {
    it('retorna inválido com todos os campos quando config é null', () => {
      const result = fiscalService.validateFiscalConfig(null);
      expect(result.isValid).toBe(false);
      expect(result.missingFields.length).toBeGreaterThan(0);
      expect(result.message).toContain('Configure em Configurações');
    });

    it('retorna inválido quando campos obrigatórios estão vazios', () => {
      const config = {
        id: 'abc',
        regime_tributario: null as any,
        ambiente: 'homologacao' as const,
        natureza_operacao: '',
        cfop_default: '',
        ncm_vidro: '',
      };
      const result = fiscalService.validateFiscalConfig(config);
      expect(result.isValid).toBe(false);
      expect(result.missingFields).toContain('Regime Tributário');
      expect(result.missingFields).toContain('Natureza da Operação');
      expect(result.missingFields).toContain('CFOP Padrão');
      expect(result.missingFields).toContain('NCM Vidro');
    });

    it('retorna válido quando todos os campos obrigatórios estão preenchidos', () => {
      const config = {
        id: 'abc',
        regime_tributario: 'SIMPLES' as const,
        ambiente: 'homologacao' as const,
        natureza_operacao: 'Venda de mercadoria',
        cfop_default: '5102',
        ncm_vidro: '7007.29.00',
      };
      const result = fiscalService.validateFiscalConfig(config);
      expect(result.isValid).toBe(true);
      expect(result.missingFields).toHaveLength(0);
      expect(result.message).toContain('completa');
    });
  });

  // ─── testCertificate ────────────────────────────────────────────────────────

  describe('testCertificate', () => {
    it('retorna inválido se caminho ou senha estão vazios', async () => {
      const result = await fiscalService.testCertificate('', 'senha');
      expect(result.valid).toBe(false);
      expect(result.message).toContain('obrigatórios');
    });

    it('retorna inválido se extensão não for .pfx ou .p12', async () => {
      const result = await fiscalService.testCertificate('/path/cert.txt', 'senha');
      expect(result.valid).toBe(false);
      expect(result.message).toContain('.pfx ou .p12');
    });

    it('retorna válido (stub) para arquivo .pfx com senha', async () => {
      const result = await fiscalService.testCertificate(
        '/path/empresa.pfx',
        'minhasenha'
      );
      expect(result.valid).toBe(true);
      expect(result.expires_at).not.toBeNull();
      expect(result.message).toContain('stub');
    });

    it('retorna válido (stub) para arquivo .p12', async () => {
      const result = await fiscalService.testCertificate(
        '/certs/vidracaria.p12',
        'pass123'
      );
      expect(result.valid).toBe(true);
    });
  });

  // ─── getFiscalConfig ────────────────────────────────────────────────────────

  describe('getFiscalConfig', () => {
    itNaEmpresa('retorna null quando não há config cadastrada', async () => {
      const mockDb = getMockDb();
      mockDb.first.mockResolvedValueOnce(null);

      const result = await fiscalService.getFiscalConfig();
      expect(result).toBeNull();
    });

    itNaEmpresa('retorna a config quando cadastrada', async () => {
      const mockDb = getMockDb();
      const fakeConfig = { id: 'cfg-1', regime_tributario: 'SIMPLES', ambiente: 'homologacao' };
      mockDb.first.mockResolvedValueOnce(fakeConfig);

      const result = await fiscalService.getFiscalConfig();
      expect(result).toEqual(fakeConfig);
    });
  });

  // ─── createInvoice — validação de config incompleta ─────────────────────────

  describe('createInvoice — sem fiscal_config', () => {
    itNaEmpresa('lança erro 422 quando fiscal_config está incompleto', async () => {
      const mockDb = getMockDb();

      // order existe
      mockDb.first.mockResolvedValueOnce({
        id: 'order-1',
        number: 10,
        total: 1500,
        cpf_cnpj: null,
        client_name: 'João',
      });

      // fiscal_config com campos faltando
      mockDb.first.mockResolvedValueOnce({
        id: 'cfg-1',
        regime_tributario: null,
        ambiente: 'homologacao',
        natureza_operacao: '',
        cfop_default: '',
        ncm_vidro: '',
      });

      await expect(
        fiscalService.createInvoice('order-1', 'NFS-e')
      ).rejects.toThrow();
    });
  });

  // ─── cancelInvoice ──────────────────────────────────────────────────────────

  describe('cancelInvoice', () => {
    itNaEmpresa('lança erro quando a nota não é encontrada', async () => {
      const mockDb = getMockDb();
      mockDb.first.mockResolvedValueOnce(null);

      await expect(fiscalService.cancelInvoice('inv-not-found')).rejects.toThrow(
        'Nota fiscal não encontrada'
      );
    });

    itNaEmpresa('lança erro quando nota já está cancelada', async () => {
      const mockDb = getMockDb();
      mockDb.first.mockResolvedValueOnce({ id: 'inv-1', status: 'CANCELADA' });

      await expect(fiscalService.cancelInvoice('inv-1')).rejects.toThrow(
        'Nota já está cancelada'
      );
    });
  });

  // ─── saveCertificate ────────────────────────────────────────────────────────

  describe('saveCertificate', () => {
    it('lança erro quando nenhum arquivo é enviado', async () => {
      await expect(fiscalService.saveCertificate(null)).rejects.toThrow(
        'Nenhum arquivo de certificado'
      );
    });

    itNaEmpresa('salva o certificado e retorna a config com o caminho', async () => {
      const mockDb = getMockDb();
      // 1st first(): existing config
      mockDb.first.mockResolvedValueOnce({
        id: 'cfg-1',
      });
      // 2nd first(): re-fetch after update -> config with path
      mockDb.first.mockResolvedValueOnce({
        id: 'cfg-1',
        certificado_digital_path: 'privado:companies/x/certificados/certificado_1.pfx',
      });

      const file = {
        buffer: Buffer.from('fake-pfx'),
        originalname: 'empresa.pfx',
        mimetype: 'application/x-pkcs12',
      };

      const result = await fiscalService.saveCertificate(file);
      const { storage } = require('../../../shared/storage');
      expect(storage.salvarCertificado).toHaveBeenCalledWith(file.buffer, '.pfx');
      expect(storage.saveFile).not.toHaveBeenCalled();
      expect(result?.certificado_digital_path).toMatch(/^privado:/);
    });
  });
});
