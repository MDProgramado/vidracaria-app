import multer from 'multer';
import { multerComContexto } from './uploadComContexto';

// Middleware genérico para upload em memória.
// Limite: 5MB por arquivo.
export const uploadMemoryMiddleware = multerComContexto(multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
  fileFilter: (req, file, cb) => {
    // Aceitar apenas JPEG, PNG, WebP
    if (file.mimetype.match(/^image\/(jpeg|png|webp)$/)) {
      cb(null, true);
    } else {
      cb(new Error('Formato de arquivo inválido. Apenas JPEG, PNG e WebP são aceitos.'));
    }
  },
}));

// Middleware para upload de certificados digitais (.pfx / .p12).
// Limite: 2MB — certificados A1 são pequenos.
export const uploadCertificateMiddleware = multerComContexto(multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'application/x-pkcs12',
      'application/pkcs12',
      'application/octet-stream',
    ];
    const ext = file.originalname.toLowerCase();
    if (ext.endsWith('.pfx') || ext.endsWith('.p12')) {
      cb(null, true);
    } else if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Formato inválido. Apenas arquivos .pfx e .p12 são aceitos.'));
    }
  },
}));
