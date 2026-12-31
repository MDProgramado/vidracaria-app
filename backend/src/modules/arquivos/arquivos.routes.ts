import { Router, Response } from 'express';
import path from 'path';
import { authenticate, AuthRequest } from '../../middleware/auth';
import { chaveEhDaEmpresa, lerPelaChave } from '../../shared/storage';

/**
 * Entrega um arquivo só para a empresa dona dele (seção 7.5 do desenho).
 * Chave de outra empresa, malformada ou que não existe: sempre o mesmo 404,
 * para não revelar se o arquivo existe.
 */
const router = Router();

const TIPOS: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
};

function naoEncontrado(res: Response): void {
  res.status(404).json({ error: 'Arquivo não encontrado' });
}

router.get('/*', authenticate, async (req: AuthRequest, res: Response, next) => {
  try {
    const chave = (req.params as Record<string, string>)[0] ?? '';
    const companyId = req.user?.companyId;
    if (!companyId || !chaveEhDaEmpresa(chave, companyId)) return naoEncontrado(res);

    const buffer = await lerPelaChave(chave);
    if (!buffer) return naoEncontrado(res);

    const ext = path.extname(chave).toLowerCase();
    const tipo = TIPOS[ext];
    res.setHeader('Content-Type', tipo ?? 'application/octet-stream');
    if (!tipo) res.setHeader('Content-Disposition', `attachment; filename="${path.basename(chave)}"`);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

export default router;
