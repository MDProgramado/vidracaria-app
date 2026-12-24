/**
 * Copia as fontes estáticas (faces da identidade) de src/ para dist/ após o tsc.
 * O tsc não copia arquivos .ttf; sem isso, em produção (node dist/index.js) o
 * pdfGenerator registraría as fontes como ausentes e cairia silenciosamente
 * para o fallback do PDFKit (Helvetica).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src', 'modules', 'budgets', 'fonts');
const DEST = path.join(ROOT, 'dist', 'modules', 'budgets', 'fonts');

if (!fs.existsSync(SRC)) {
  console.warn('[copy-fonts] Fonte de fontes não encontrada em ' + SRC + ' — pulando cópia.');
  process.exit(0);
}

fs.mkdirSync(DEST, { recursive: true });

let copied = 0;
for (const file of fs.readdirSync(SRC)) {
  if (!/\.(ttf|otf)$/i.test(file)) continue;
  fs.copyFileSync(path.join(SRC, file), path.join(DEST, file));
  copied++;
  console.log('[copy-fonts] Copiado: ' + file);
}

if (copied === 0) {
  console.warn('[copy-fonts] Nenhum .ttf/.otf encontrado em ' + SRC);
}