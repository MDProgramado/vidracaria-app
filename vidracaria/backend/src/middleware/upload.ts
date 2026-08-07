import multer from 'multer';

// Middleware genérico para upload em memória.
// Limite: 5MB por arquivo.
export const uploadMemoryMiddleware = multer({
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
});
