import { pdfQueue } from '../config/queue';
import { budgetService } from '../modules/budgets/budgets.service';
import { generateBudgetPdf } from '../modules/budgets/pdfGenerator';
import { env } from '../config/env';
import { logger } from '../shared/logger';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import db from '../config/database';
import { scoped } from '../shared/companyScope';
import { rodarJobNaEmpresa } from '../shared/jobsDaEmpresa';

// Opcional: Configuração do S3 para salvar o PDF
let s3Client: S3Client | null = null;
if (env.S3_ENDPOINT && env.S3_ACCESS_KEY && env.S3_SECRET_KEY) {
  s3Client = new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION || 'us-east-1',
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY,
      secretAccessKey: env.S3_SECRET_KEY
    },
    forcePathStyle: true,
  });
}

/**
 * Gera o PDF de um orçamento. Roda na empresa do job: o orçamento de outra
 * empresa não é achado, e o job sem empresa falha sem mexer em nada.
 */
export async function processarPdf(data: { budgetId: string; companyId?: string }) {
  const { budgetId } = data;
  return rodarJobNaEmpresa(data, 'PDF Job', async () => {
    logger.info(`[PDF Job] Processing PDF generation for budget ${budgetId}`);

    try {
      const budget = await budgetService.getBudget(budgetId);
      if (!budget) {
        throw new Error('Budget not found');
      }

      // Gera o buffer
      const pdfBuffer = await generateBudgetPdf(budget);

      let pdfUrl = '';

      if (s3Client && env.S3_BUCKET) {
        // Salva no S3
        const objectKey = `budgets/${budgetId}/orcamento_${budgetId}.pdf`;
        await s3Client.send(new PutObjectCommand({
          Bucket: env.S3_BUCKET,
          Key: objectKey,
          Body: pdfBuffer,
          ContentType: 'application/pdf',
        }));
        
        pdfUrl = `${env.S3_ENDPOINT}/${env.S3_BUCKET}/${objectKey}`;
        logger.info(`[PDF Job] PDF saved to S3: ${pdfUrl}`);
      } else {
        // Se não tiver S3, podemos salvar no banco ou no disco local.
        // Como o PDF agora precisa ser retornado no futuro, salvaremos um link fake
        // para desenvolvimento, mas em produção deve usar S3.
        pdfUrl = `/api/budgets/${budgetId}/pdf/download`;
        logger.info(`[PDF Job] S3 not configured. PDF generated in memory for ${budgetId}`);
      }

      // Atualiza o orçamento com a URL do PDF gerado
      await scoped('budgets').where('id', budgetId).update({
        pdf_url: pdfUrl,
        updated_at: db.fn.now()
      });

      return { pdfUrl, budgetId };
    } catch (err: any) {
      logger.error(`[PDF Job] Error generating PDF for budget ${budgetId}: ${err.message}`);
      throw err;
    }
  });
}

if (pdfQueue) {
  pdfQueue.process((job) => processarPdf(job.data));
}
