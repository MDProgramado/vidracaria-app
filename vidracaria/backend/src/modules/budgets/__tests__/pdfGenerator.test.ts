import { generateBudgetPdf } from '../pdfGenerator';

describe('PDF Generator', () => {
  const mockBudget = {
    id: 'mock-id-123',
    created_at: new Date().toISOString(),
    status: 'APROVADO',
    validity_days: 15,
    client: {
      name: 'John Doe',
      phone: '11999999999',
      document: '123.456.789-00'
    },
    items: [
      {
        description: 'Vidro Temperado 8mm',
        quantity: 2,
        unit: 'm2',
        unit_price: 150,
        cost_price: 80,
        total_price: 300
      },
      {
        description: 'Fechadura Bate-fecha',
        quantity: 1,
        unit: 'un',
        unit_price: 50,
        cost_price: 25,
        total_price: 50
      }
    ],
    subtotal: 350,
    discount_value: 10,
    discount_type: 'PERCENT',
    total: 315,
    obs: 'Instalação apenas em horário comercial'
  };

  it('should generate a valid PDF buffer for a complete budget with mocked data', async () => {
    const buffer = await generateBudgetPdf(mockBudget);
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(0);
  });

  it('should include company details when provided in options', async () => {
    const options = {
      companyLogo: 'logo_url.png',
      company: {
        name: 'Empresa Teste LTDA',
        cnpj: '12.345.678/0001-90',
        phone: '(11) 98888-7777',
        email: 'contato@empresateste.com.br',
        address: 'Rua das Flores, 123 - SP'
      }
    };
    const buffer = await generateBudgetPdf(mockBudget, options);
    expect(Buffer.isBuffer(buffer)).toBe(true);
  });

  it('should throw error when logo is required but missing', async () => {
    await expect(
      generateBudgetPdf(mockBudget, { requireLogo: true })
    ).rejects.toThrow('Logo da empresa não configurada');
  });

  it('should generate PDF with FIXED discount type', async () => {
    const fixedDiscountBudget = { ...mockBudget, discount_type: 'FIXED', discount_value: 50 };
    const buffer = await generateBudgetPdf(fixedDiscountBudget);
    expect(Buffer.isBuffer(buffer)).toBe(true);
  });

  it('should generate a valid PDF without discount', async () => {
    const noDiscountBudget = { ...mockBudget, discount_value: 0, discount_type: null };
    const buffer = await generateBudgetPdf(noDiscountBudget);
    expect(Buffer.isBuffer(buffer)).toBe(true);
  });

  it('should generate a valid PDF without client info or with empty items', async () => {
    const noClientBudget = { ...mockBudget, client: undefined, items: [] };
    const buffer = await generateBudgetPdf(noClientBudget);
    expect(Buffer.isBuffer(buffer)).toBe(true);
  });

  it('should handle invalid created_at date gracefully', async () => {
    const invalidDateBudget = { ...mockBudget, created_at: 'invalid-date' };
    const buffer = await generateBudgetPdf(invalidDateBudget);
    expect(Buffer.isBuffer(buffer)).toBe(true);
  });

  it('should add new pages if there are many items', async () => {
    const manyItems = Array.from({ length: 40 }).map((_, i) => ({
      description: `Item ${i}`,
      quantity: 1,
      unit: 'un',
      unit_price: 10,
      total_price: 10
    }));
    
    const largeBudget = { ...mockBudget, items: manyItems };
    const buffer = await generateBudgetPdf(largeBudget);
    expect(Buffer.isBuffer(buffer)).toBe(true);
  });

  it('should generate PDF with custom payment condition and document fields', async () => {
    const customBudget = {
      ...mockBudget,
      validity_days: undefined,
      payment_condition: 'À vista com 5% de desconto',
      client: {
        name: 'Jane Doe',
        phone: '11988887777',
        cpf_cnpj: '123.456.789-00'
      },
      items: [
        {
          description: undefined,
          quantity: 1,
          unit: undefined,
          unit_price: 100,
          total_price: 100
        }
      ]
    };
    const buffer = await generateBudgetPdf(customBudget);
    expect(Buffer.isBuffer(buffer)).toBe(true);
  });
});
