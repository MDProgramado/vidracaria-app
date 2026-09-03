import { z } from 'zod';

export const regimeTributarioEnum = z.enum(['MEI', 'SIMPLES', 'PRESUMIDO', 'REAL']);
export const ambienteEnum = z.enum(['homologacao', 'producao']);
export const invoiceTypeEnum = z.enum(['NFS-e', 'NFe', 'NFC-e']);

const optionalString = z.string().max(500).optional().nullable();

export const FiscalConfigSchema = z.object({
  body: z.object({
    regime_tributario: regimeTributarioEnum.optional().nullable(),
    ambiente: ambienteEnum.optional(),
    certificado_digital_path: optionalString,
    certificado_password: optionalString,
    natureza_operacao: z.string().max(255).optional().nullable(),
    cfop_default: z.string().max(10).optional().nullable(),
    cst_csosn: z.string().max(10).optional().nullable(),
    ncm_vidro: z.string().max(20).optional().nullable(),
    ncm_box: z.string().max(20).optional().nullable(),
    ncm_acessorios: z.string().max(20).optional().nullable(),
    cest: z.string().max(20).optional().nullable(),
    origem_mercadoria: z.string().max(5).optional().nullable(),
    rps_serie: z.string().max(10).optional().nullable(),
    rps_lote: z.number().int().optional().nullable(),
  }),
});

export const CreateInvoiceSchema = z.object({
  body: z.object({
    order_id: z.string().uuid(),
    invoice_type: invoiceTypeEnum,
  }),
});

export const TestCertificateSchema = z.object({
  body: z.object({
    certificado_digital_path: z.string().min(1),
    certificado_password: z.string().min(1),
  }),
});
