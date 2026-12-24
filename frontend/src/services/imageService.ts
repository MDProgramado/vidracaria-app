import { api } from './api';

export type ImageGenStatus =
  | 'sem_geracao'
  | 'gerando'
  | 'pendente_aprovacao'
  | 'aprovado'
  | 'descartado'
  | 'erro_geracao';

export interface ReferencePhoto {
  id: string;
  photo_url: string;
  category: string;
  material?: string | null;
  width_range?: string | null;
  height_range?: string | null;
  description?: string | null;
  created_at: string;
}

export interface ItemImageStatus {
  item_id: string;
  image_gen_status: ImageGenStatus;
  base_photo_url?: string | null;
  generated_image_url?: string | null;
  image_gen_error?: string | null;
}

export const imageService = {
  // ─── Catálogo de fotos de referência (Fonte 1) ───
  listReferencePhotos: async (category?: string): Promise<ReferencePhoto[]> => {
    const response = await api.get('/reference-photos', { params: category ? { category } : {} });
    return response.data;
  },

  uploadReferencePhoto: async (file: File, meta: { category?: string; material?: string; width_range?: string; height_range?: string; description?: string }): Promise<ReferencePhoto> => {
    const formData = new FormData();
    formData.append('file', file);
    if (meta.category) formData.append('category', meta.category);
    if (meta.material) formData.append('material', meta.material);
    if (meta.width_range) formData.append('width_range', meta.width_range);
    if (meta.height_range) formData.append('height_range', meta.height_range);
    if (meta.description) formData.append('description', meta.description);
    const response = await api.post('/reference-photos', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  updateReferencePhoto: async (id: string, meta: Partial<Omit<ReferencePhoto, 'id' | 'photo_url' | 'created_at'>>): Promise<ReferencePhoto> => {
    const response = await api.put(`/reference-photos/${id}`, meta);
    return response.data;
  },

  deleteReferencePhoto: async (id: string): Promise<void> => {
    await api.delete(`/reference-photos/${id}`);
  },

  // ─── Imagem por item (Fonte 2) ───
  uploadItemBasePhoto: async (itemId: string, file: File): Promise<any> => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post(`/budget-items/${itemId}/photo`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  getItemImageStatus: async (itemId: string): Promise<ItemImageStatus> => {
    const response = await api.get(`/budget-items/${itemId}/image-status`);
    return response.data;
  },

  approveItemImage: async (itemId: string): Promise<any> => {
    const response = await api.post(`/budget-items/${itemId}/image/approve`);
    return response.data;
  },

  rejectItemImage: async (itemId: string): Promise<any> => {
    const response = await api.post(`/budget-items/${itemId}/image/reject`);
    return response.data;
  },

  getBudgetPendings: async (budgetId: string): Promise<any[]> => {
    const response = await api.get(`/budgets/${budgetId}/image-pendings`);
    return response.data;
  },
};