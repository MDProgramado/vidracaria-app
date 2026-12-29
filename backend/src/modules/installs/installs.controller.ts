import { Request, Response } from 'express';
import { installsService, conferirOSDaEmpresa } from './installs.service';
import { processUpload } from '../../shared/imageProcessor';
import fs from 'fs';
import path from 'path';

export const installsController = {
  async completeInstall(req: Request, res: Response) {
    try {
      const orderId = req.params.orderId as string;
      // Confere a OS antes de processar as fotos: de outra empresa é 404.
      await conferirOSDaEmpresa(orderId);
      const data = req.body;
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };

      // Processar fotos recebidas
      const photos = (files && files['photos']) ? files['photos'] : [];
      let photoUrls: string[] = [];

      if (photos.length > 0) {
        const results = await Promise.all(
          photos.map(file => processUpload(file.buffer, file.originalname))
        );
        results.forEach(res => photoUrls.push(res.optimizedUrl));
      } else if (Array.isArray(data.photo_urls) && data.photo_urls.length > 0) {
        photoUrls = data.photo_urls;
      }

      // Processar assinatura (se existir via multer file ou base64 body ou URL)
      let signatureUrl: string | undefined;
      const signatureFile = (files && files['signature']) ? files['signature'][0] : undefined;
      
      if (signatureFile) {
        const result = await processUpload(signatureFile.buffer, 'signature.png');
        signatureUrl = result.optimizedUrl;
      } else if (data.signature) {
        // Se vier como base64 no body
        const base64Data = data.signature.replace(/^data:image\/png;base64,/, "");
        const buffer = Buffer.from(base64Data, 'base64');
        const result = await processUpload(buffer, 'signature.png');
        signatureUrl = result.optimizedUrl;
      } else if (data.client_signature_url) {
        signatureUrl = data.client_signature_url;
      }

      const result = await installsService.completeInstall(req.params.orderId as string, {
        ...data,
        user_id: (req as any).user?.id
      }, photoUrls, signatureUrl);

      res.status(201).json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: error.errors });
      } else {
        const status = /^Ordem de serviço não encontrada/.test(error?.message || '') ? 404 : 400;
        res.status(status).json({ error: error.message });
      }
    }
  }
};
